/**
 * Google Apps Script Backend (Code.gs)
 * ระบบออกเกียรติบัตร กลุ่มพัฒนาคุณภาพการศึกษาตะเคียนลมศักดิ์ สพป.ศรีสะเกษ เขต 3
 * Spreadsheet ID: 1YQYTPyULIx57cAaytIpT1Q7YHpVbVJHbeOhnKP-MnaY
 */

const SPREADSHEET_ID = '1YQYTPyULIx57cAaytIpT1Q7YHpVbVJHbeOhnKP-MnaY';
const SHEET_ACCOUNT = 'Account';
const SHEET_TRAININGS = 'Trainings';
const SHEET_CERTIFICATES = 'Certificates';
const SHEET_SETTINGS = 'Settings';
const SHEET_ASSETS = 'Assets';
const ASSET_REF_PREFIX = 'ASSET_REF:';
const MAX_CELL_CHARS = 45000;
const MAX_ASSET_CHARS = 1200000;

function getSpreadsheet() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getThaiCurrentYear() {
  const now = new Date();
  return String(now.getFullYear() + 543);
}

function ensureSystemSheets() {
  const ss = getSpreadsheet();

  // Ensure Account sheet exists only if missing (never overwrite existing Account sheet)
  let accountSheet = ss.getSheetByName(SHEET_ACCOUNT);
  if (!accountSheet) {
    accountSheet = ss.insertSheet(SHEET_ACCOUNT);
    accountSheet.appendRow(['username', 'password', 'name', 'role']);
    accountSheet.appendRow(['admin', '1234', 'ผู้ดูแลระบบ กลุ่มฯ ตะเคียนลมศักดิ์', 'Admin']);
  }

  let trainingsSheet = ss.getSheetByName(SHEET_TRAININGS);
  if (!trainingsSheet) {
    trainingsSheet = ss.insertSheet(SHEET_TRAININGS);
    trainingsSheet.appendRow([
      'trainingId',
      'title',
      'description',
      'trainingDate',
      'location',
      'signerName',
      'signerPosition',
      'signerSignature',
      'certPrefix',
      'certYear',
      'status',
      'createdAt',
      'createdBy',
      'certTemplate',
      'templateMode',
      'nameOffsetY',
      'emblemImage',
      'layoutConfig',
    ]);
  }

  let certSheet = ss.getSheetByName(SHEET_CERTIFICATES);
  if (!certSheet) {
    certSheet = ss.insertSheet(SHEET_CERTIFICATES);
    certSheet.appendRow([
      'certId',
      'certNumber',
      'runningSeq',
      'trainingId',
      'trainingTitle',
      'fullName',
      'position',
      'affiliation',
      'issuedAt',
      'approvalStatus',
    ]);
  }

  let settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SHEET_SETTINGS);
    settingsSheet.appendRow(['key', 'value']);
    settingsSheet.appendRow(['nextSequence', '1']);
    settingsSheet.appendRow(['defaultPrefix', 'ตลศ.']);
    settingsSheet.appendRow(['defaultYear', getThaiCurrentYear()]);
    settingsSheet.appendRow(['numberDigits', '4']);
    settingsSheet.appendRow(['defaultEmblem', '']);
  }

  let assetsSheet = ss.getSheetByName(SHEET_ASSETS);
  if (!assetsSheet) {
    assetsSheet = ss.insertSheet(SHEET_ASSETS);
    assetsSheet.appendRow(['assetKey', 'chunkIndex', 'chunkData', 'updatedAt']);
  }

  return { ss, accountSheet, trainingsSheet, certSheet, settingsSheet, assetsSheet };
}

function deleteAssetValue(assetsSheet, assetKey) {
  if (!assetsSheet || !assetKey) return;
  const lastRow = assetsSheet.getLastRow();
  if (lastRow <= 1) return;
  const rows = assetsSheet.getRange(2, 1, lastRow - 1, 1).getValues();
  const rowsToDelete = [];
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === assetKey) {
      rowsToDelete.push(i + 2);
    }
  }
  for (let i = rowsToDelete.length - 1; i >= 0; i--) {
    assetsSheet.deleteRow(rowsToDelete[i]);
  }
}

function saveAssetValue(assetsSheet, assetKey, rawValue) {
  const val = String(rawValue || '');
  deleteAssetValue(assetsSheet, assetKey);
  if (!val) return '';
  if (val.length <= MAX_CELL_CHARS || !assetsSheet) {
    return val;
  }

  const nowIso = new Date().toISOString();
  const chunkRows = [];
  let idx = 0;
  for (let offset = 0; offset < val.length; offset += MAX_CELL_CHARS) {
    chunkRows.push([assetKey, idx, val.slice(offset, offset + MAX_CELL_CHARS), nowIso]);
    idx++;
  }
  if (chunkRows.length > 0) {
    const startRow = assetsSheet.getLastRow() + 1;
    assetsSheet.getRange(startRow, 1, chunkRows.length, 4).setValues(chunkRows);
  }
  return ASSET_REF_PREFIX + assetKey;
}

function readAssetsMap(assetsSheet) {
  const map = {};
  if (!assetsSheet) return map;
  const lastRow = assetsSheet.getLastRow();
  if (lastRow <= 1) return map;

  const rows = assetsSheet.getRange(2, 1, lastRow - 1, 3).getValues();
  const grouped = {};
  for (let i = 0; i < rows.length; i++) {
    const key = String(rows[i][0] || '').trim();
    if (!key) continue;
    const chunkIndex = Number(rows[i][1] || 0);
    const chunkData = String(rows[i][2] || '');
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push({ idx: chunkIndex, data: chunkData });
  }

  Object.keys(grouped).forEach(function (key) {
    grouped[key].sort(function (a, b) {
      return a.idx - b.idx;
    });
    map[key] = grouped[key]
      .map(function (item) {
        return item.data;
      })
      .join('');
  });
  return map;
}

function resolveAssetValue(rawVal, assetsMap) {
  const str = String(rawVal || '');
  if (str.indexOf(ASSET_REF_PREFIX) === 0) {
    const key = str.slice(ASSET_REF_PREFIX.length);
    return (assetsMap && assetsMap[key]) || '';
  }
  return str;
}

function getSettingsMap(settingsSheet, assetsSheet) {
  const rows = settingsSheet.getDataRange().getValues();
  const map = {
    nextSequence: 1,
    defaultPrefix: 'ตลศ.',
    defaultYear: getThaiCurrentYear(),
    numberDigits: 4,
    defaultEmblem: '',
    publicAppUrl: '',
  };

  for (let i = 1; i < rows.length; i++) {
    const key = String(rows[i][0] || '').trim();
    const val = String(rows[i][1] || '').trim();
    if (key === 'nextSequence') map.nextSequence = Math.max(1, parseInt(val, 10) || 1);
    if (key === 'defaultPrefix' && val) map.defaultPrefix = val;
    if (key === 'defaultYear' && val) map.defaultYear = val;
    if (key === 'numberDigits') map.numberDigits = Math.min(6, Math.max(2, parseInt(val, 10) || 4));
    if (key === 'defaultEmblem') map.defaultEmblem = val;
    if (key === 'publicAppUrl') map.publicAppUrl = val;
  }

  if (map.defaultEmblem.indexOf(ASSET_REF_PREFIX) === 0 && assetsSheet) {
    const assetsMap = readAssetsMap(assetsSheet);
    map.defaultEmblem = resolveAssetValue(map.defaultEmblem, assetsMap);
  }
  return map;
}

function saveSettingsMap(settingsSheet, newSettings, assetsSheet) {
  const storedEmblem = assetsSheet
    ? saveAssetValue(assetsSheet, 'SETTINGS_DEFAULT_EMBLEM', String(newSettings.defaultEmblem || ''))
    : String(newSettings.defaultEmblem || '');

  settingsSheet.clearContents();
  settingsSheet.appendRow(['key', 'value']);
  settingsSheet.appendRow(['nextSequence', String(Math.max(1, parseInt(newSettings.nextSequence, 10) || 1))]);
  settingsSheet.appendRow(['defaultPrefix', String(newSettings.defaultPrefix || 'ตลศ.').trim()]);
  settingsSheet.appendRow(['defaultYear', String(newSettings.defaultYear || getThaiCurrentYear()).trim()]);
  settingsSheet.appendRow(['numberDigits', String(Math.min(6, Math.max(2, parseInt(newSettings.numberDigits, 10) || 4)))]);
  settingsSheet.appendRow(['defaultEmblem', storedEmblem]);
  settingsSheet.appendRow(['publicAppUrl', String(newSettings.publicAppUrl || '').trim()]);
}

function readTrainings(trainingsSheet, certSheet, assetsSheet) {
  const rows = trainingsSheet.getDataRange().getValues();
  const certRows = certSheet.getDataRange().getValues();
  const assetsMap = assetsSheet ? readAssetsMap(assetsSheet) : null;

  const counts = {};
  const pendingCounts = {};
  for (let i = 1; i < certRows.length; i++) {
    const tId = String(certRows[i][3] || '').trim();
    if (!tId) continue;
    const certNum = String(certRows[i][1] || '').trim();
    const rawApproval = String(certRows[i][9] || '').trim().toUpperCase();
    const isPending = rawApproval === 'PENDING' || (!rawApproval && !certNum);
    if (isPending) {
      pendingCounts[tId] = (pendingCounts[tId] || 0) + 1;
    } else {
      counts[tId] = (counts[tId] || 0) + 1;
    }
  }

  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    const trainingId = String(r[0]);
    list.push({
      trainingId: trainingId,
      title: String(r[1] || ''),
      description: String(r[2] || ''),
      trainingDate:
        r[3] instanceof Date
          ? Utilities.formatDate(r[3], 'Asia/Bangkok', 'yyyy-MM-dd')
          : String(r[3] || ''),
      location: String(r[4] || ''),
      signerName: String(r[5] || ''),
      signerPosition: String(r[6] || ''),
      signerSignature: assetsMap ? resolveAssetValue(r[7], assetsMap) : String(r[7] || ''),
      certPrefix: String(r[8] || 'ตลศ.'),
      certYear: String(r[9] || getThaiCurrentYear()),
      status: String(r[10] || 'OPEN') === 'CLOSED' ? 'CLOSED' : 'OPEN',
      createdAt: String(r[11] || ''),
      createdBy: String(r[12] || ''),
      issuedCount: counts[trainingId] || 0,
      pendingCount: pendingCounts[trainingId] || 0,
      certTemplate: assetsMap ? resolveAssetValue(r[13], assetsMap) : String(r[13] || ''),
      templateMode: String(r[14] || 'FRAME_ONLY') === 'FULL_DESIGN' ? 'FULL_DESIGN' : 'FRAME_ONLY',
      nameOffsetY: Number(r[15] || 0),
      emblemImage: assetsMap ? resolveAssetValue(r[16], assetsMap) : String(r[16] || ''),
      layoutConfig: (function () {
        try {
          return r[17] ? JSON.parse(String(r[17])) : null;
        } catch (err) {
          return null;
        }
      })(),
    });
  }

  return list.reverse();
}

function readCertificates(certSheet) {
  const rows = certSheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    const certNumber = String(r[1] || '').trim();
    const rawStatus = String(r[9] || '').trim().toUpperCase();
    const approvalStatus =
      rawStatus === 'PENDING'
        ? 'PENDING'
        : rawStatus === 'ISSUED' || certNumber
          ? 'ISSUED'
          : 'PENDING';
    list.push({
      certId: String(r[0]),
      certNumber: certNumber,
      runningSeq: Number(r[2] || 0),
      approvalStatus: approvalStatus,
      trainingId: String(r[3] || ''),
      trainingTitle: String(r[4] || ''),
      fullName: String(r[5] || ''),
      position: String(r[6] || ''),
      affiliation: String(r[7] || ''),
      issuedAt: String(r[8] || ''),
    });
  }
  return list.reverse();
}

function verifyAdminAccount(accountSheet, inputUsername, inputPassword) {
  const rows = accountSheet.getDataRange().getValues();
  if (rows.length === 0) {
    return null;
  }

  // Detect header columns flexibly
  const header = rows[0].map(function (cell) {
    return String(cell || '').trim().toLowerCase();
  });

  let userCol = header.findIndex(function (h) {
    return ['username', 'user', 'email', 'account', 'ชื่อผู้ใช้', 'บัญชีผู้ใช้', 'ไอดี'].indexOf(h) !== -1;
  });
  let passCol = header.findIndex(function (h) {
    return ['password', 'pass', 'pwd', 'รหัสผ่าน'].indexOf(h) !== -1;
  });
  let nameCol = header.findIndex(function (h) {
    return ['name', 'fullname', 'displayname', 'ชื่อ', 'ชื่อ-สกุล', 'ชื่อ-นามสกุล'].indexOf(h) !== -1;
  });
  let roleCol = header.findIndex(function (h) {
    return ['role', 'position', 'สิทธิ์', 'ตำแหน่ง'].indexOf(h) !== -1;
  });

  let startRow = 1;
  if (userCol === -1 && passCol === -1) {
    // Fallback if sheet has no standard headers
    if (rows[0].length >= 2) {
      userCol = 0;
      passCol = 1;
      nameCol = rows[0].length >= 3 ? 2 : -1;
      roleCol = rows[0].length >= 4 ? 3 : -1;
      // Check if row 0 looks like a header label
      const firstCell = String(rows[0][0] || '').toLowerCase();
      startRow = firstCell.indexOf('user') !== -1 || firstCell.indexOf('ชื่อ') !== -1 ? 1 : 0;
    } else {
      // Single-column password-only sheet
      passCol = 0;
      startRow = String(rows[0][0] || '').toLowerCase().indexOf('pass') !== -1 ? 1 : 0;
    }
  }

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    const sheetPass = String(row[passCol] || '').trim();
    const sheetUser = userCol >= 0 ? String(row[userCol] || '').trim() : '';

    if (!sheetPass) continue;

    const passMatches = sheetPass === String(inputPassword || '').trim();
    const userMatches =
      userCol === -1 ||
      !sheetUser ||
      sheetUser.toLowerCase() === String(inputUsername || '').trim().toLowerCase();

    if (passMatches && userMatches) {
      return {
        username: sheetUser || inputUsername || 'admin',
        name: nameCol >= 0 && row[nameCol] ? String(row[nameCol]).trim() : sheetUser || 'ผู้ดูแลระบบ',
        role: roleCol >= 0 && row[roleCol] ? String(row[roleCol]).trim() : 'Admin',
      };
    }
  }

  return null;
}

function padRunningNumber(num, digits) {
  let s = String(num);
  while (s.length < digits) {
    s = '0' + s;
  }
  return s;
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || '';
    const sheets = ensureSystemSheets();

    if (action === 'getDashboard') {
      const trainings = readTrainings(sheets.trainingsSheet, sheets.certSheet, sheets.assetsSheet);
      const certificates = readCertificates(sheets.certSheet);
      const settings = getSettingsMap(sheets.settingsSheet, sheets.assetsSheet);

      // Hydrate text metadata onto certificates (large image assets stay on trainings to keep response fast)
      const trainingMap = {};
      trainings.forEach(function (t) {
        trainingMap[t.trainingId] = t;
      });

      const hydratedCerts = certificates.map(function (c) {
        const t = trainingMap[c.trainingId];
        if (t) {
          c.description = t.description;
          c.trainingDate = t.trainingDate;
          c.location = t.location;
          c.signerName = t.signerName;
          c.signerPosition = t.signerPosition;
          c.templateMode = t.templateMode;
          c.nameOffsetY = t.nameOffsetY;
          c.layoutConfig = t.layoutConfig;
        }
        return c;
      });

      return jsonResponse({
        success: true,
        data: {
          trainings: trainings,
          certificates: hydratedCerts,
          settings: settings,
        },
      });
    }

    if (action === 'getPublicTraining') {
      const trainingId = String((e.parameter && e.parameter.trainingId) || '').trim();
      if (!trainingId) {
        return jsonResponse({ success: false, message: 'ไม่พบรหัสรายการอบรม' });
      }

      const trainings = readTrainings(sheets.trainingsSheet, sheets.certSheet, sheets.assetsSheet);
      const training = trainings.find(function (t) {
        return t.trainingId === trainingId;
      });

      if (!training) {
        return jsonResponse({ success: false, message: 'ไม่พบข้อมูลการอบรมสัมมนานี้ในระบบ' });
      }

      const allCerts = readCertificates(sheets.certSheet);
      const recentCertificates = allCerts
        .filter(function (c) {
          return c.trainingId === trainingId;
        })
        .map(function (c) {
          c.description = training.description;
          c.trainingDate = training.trainingDate;
          c.location = training.location;
          c.signerName = training.signerName;
          c.signerPosition = training.signerPosition;
          c.templateMode = training.templateMode;
          c.nameOffsetY = training.nameOffsetY;
          c.layoutConfig = training.layoutConfig;
          return c;
        });

      return jsonResponse({
        success: true,
        data: {
          training: training,
          recentCertificates: recentCertificates,
        },
      });
    }

    return jsonResponse({
      success: true,
      message: 'Takhian Lom Sak Certificate System API Ready',
    });
  } catch (err) {
    return jsonResponse({
      success: false,
      message: 'เกิดข้อผิดพลาด: ' + err.message,
    });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || '';
    const sheets = ensureSystemSheets();

    if (action === 'login') {
      const user = verifyAdminAccount(sheets.accountSheet, body.username, body.password);
      if (!user) {
        return jsonResponse({
          success: false,
          message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (ตรวจสอบจากชีต Account)',
        });
      }
      return jsonResponse({
        success: true,
        data: { user: user },
      });
    }

    if (action === 'createTraining') {
      const settings = getSettingsMap(sheets.settingsSheet);
      const trainingId = 'TRN-' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd-HHmmss');
      const nowIso = new Date().toISOString();

      const training = {
        trainingId: trainingId,
        title: String(body.title || '').trim(),
        description: String(body.description || '').trim(),
        trainingDate: String(body.trainingDate || '').trim(),
        location: String(body.location || '').trim(),
        signerName: String(body.signerName || '').trim(),
        signerPosition: String(body.signerPosition || '').trim(),
        signerSignature: String(body.signerSignature || ''),
        certPrefix: String(body.certPrefix || settings.defaultPrefix).trim(),
        certYear: String(body.certYear || settings.defaultYear).trim(),
        status: String(body.status || 'OPEN') === 'CLOSED' ? 'CLOSED' : 'OPEN',
        createdAt: nowIso,
        createdBy: String(body.createdBy || 'admin').trim(),
        issuedCount: 0,
        certTemplate: String(body.certTemplate || ''),
        templateMode: String(body.templateMode || 'FRAME_ONLY') === 'FULL_DESIGN' ? 'FULL_DESIGN' : 'FRAME_ONLY',
        nameOffsetY: Number(body.nameOffsetY || 0),
        emblemImage: String(body.emblemImage || ''),
        layoutConfig: body.layoutConfig || null,
      };

      if (!training.title || !training.trainingDate || !training.location || !training.signerName || !training.signerPosition) {
        return jsonResponse({
          success: false,
          message: 'กรุณากรอกข้อมูลรายการอบรมให้ครบถ้วน',
        });
      }

      if (
        training.certTemplate.length > MAX_ASSET_CHARS ||
        training.emblemImage.length > MAX_ASSET_CHARS ||
        training.signerSignature.length > MAX_ASSET_CHARS
      ) {
        return jsonResponse({
          success: false,
          message: 'ขนาดไฟล์ภาพใหญ่เกินขีดจำกัดสูงสุดของระบบ กรุณาใช้ภาพขนาดไม่เกิน 900 KB',
        });
      }

      const storedSignature = saveAssetValue(
        sheets.assetsSheet,
        'SIG_' + trainingId,
        training.signerSignature
      );
      const storedTemplate = saveAssetValue(
        sheets.assetsSheet,
        'TPL_' + trainingId,
        training.certTemplate
      );
      const storedEmblem = saveAssetValue(
        sheets.assetsSheet,
        'EMB_' + trainingId,
        training.emblemImage
      );

      sheets.trainingsSheet.appendRow([
        training.trainingId,
        training.title,
        training.description,
        training.trainingDate,
        training.location,
        training.signerName,
        training.signerPosition,
        storedSignature,
        training.certPrefix,
        training.certYear,
        training.status,
        training.createdAt,
        training.createdBy,
        storedTemplate,
        training.templateMode,
        training.nameOffsetY,
        storedEmblem,
        training.layoutConfig ? JSON.stringify(training.layoutConfig) : '',
      ]);

      return jsonResponse({
        success: true,
        data: { training: training },
      });
    }

    if (action === 'updateTraining') {
      const trainingId = String(body.trainingId || '').trim();
      if (!trainingId) {
        return jsonResponse({ success: false, message: 'ไม่พบรหัสรายการอบรมที่ต้องการแก้ไข' });
      }

      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const trainingDate = String(body.trainingDate || '').trim();
      const location = String(body.location || '').trim();
      const signerName = String(body.signerName || '').trim();
      const signerPosition = String(body.signerPosition || '').trim();
      const signerSignature = String(body.signerSignature || '');
      const certPrefix = String(body.certPrefix || '').trim();
      const certYear = String(body.certYear || getThaiCurrentYear()).trim();
      const certTemplate = String(body.certTemplate || '');
      const templateMode =
        String(body.templateMode || 'FRAME_ONLY') === 'FULL_DESIGN' ? 'FULL_DESIGN' : 'FRAME_ONLY';
      const nameOffsetY = Number(body.nameOffsetY || 0);
      const emblemImage = String(body.emblemImage || '');
      const layoutConfig = body.layoutConfig || null;

      if (!title || !trainingDate || !location || !signerName || !signerPosition) {
        return jsonResponse({
          success: false,
          message: 'กรุณากรอกข้อมูลรายการอบรมให้ครบถ้วน',
        });
      }

      if (
        certTemplate.length > MAX_ASSET_CHARS ||
        emblemImage.length > MAX_ASSET_CHARS ||
        signerSignature.length > MAX_ASSET_CHARS
      ) {
        return jsonResponse({
          success: false,
          message: 'ขนาดไฟล์ภาพใหญ่เกินขีดจำกัดสูงสุดของระบบ กรุณาใช้ภาพขนาดไม่เกิน 900 KB',
        });
      }

      const rows = sheets.trainingsSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === trainingId) {
          const existingStatus = String(rows[i][10] || 'OPEN') === 'CLOSED' ? 'CLOSED' : 'OPEN';
          const nextStatus = body.status
            ? String(body.status) === 'CLOSED'
              ? 'CLOSED'
              : 'OPEN'
            : existingStatus;
          const existingCreatedAt = String(rows[i][11] || '');
          const existingCreatedBy = String(rows[i][12] || 'admin');

          const storedSignature = saveAssetValue(
            sheets.assetsSheet,
            'SIG_' + trainingId,
            signerSignature
          );
          const storedTemplate = saveAssetValue(
            sheets.assetsSheet,
            'TPL_' + trainingId,
            certTemplate
          );
          const storedEmblem = saveAssetValue(
            sheets.assetsSheet,
            'EMB_' + trainingId,
            emblemImage
          );

          sheets.trainingsSheet.getRange(i + 1, 2, 1, 17).setValues([
            [
              title,
              description,
              trainingDate,
              location,
              signerName,
              signerPosition,
              storedSignature,
              certPrefix,
              certYear,
              nextStatus,
              existingCreatedAt,
              existingCreatedBy,
              storedTemplate,
              templateMode,
              nameOffsetY,
              storedEmblem,
              layoutConfig ? JSON.stringify(layoutConfig) : '',
            ],
          ]);

          // Sync trainingTitle in Certificates sheet if title changed
          const certRows = sheets.certSheet.getDataRange().getValues();
          for (let c = 1; c < certRows.length; c++) {
            if (String(certRows[c][3] || '').trim() === trainingId) {
              sheets.certSheet.getRange(c + 1, 5).setValue(title);
            }
          }

          const updatedTraining = {
            trainingId: trainingId,
            title: title,
            description: description,
            trainingDate: trainingDate,
            location: location,
            signerName: signerName,
            signerPosition: signerPosition,
            signerSignature: signerSignature,
            certPrefix: certPrefix,
            certYear: certYear,
            status: nextStatus,
            createdAt: existingCreatedAt,
            createdBy: existingCreatedBy,
            certTemplate: certTemplate,
            templateMode: templateMode,
            nameOffsetY: nameOffsetY,
            emblemImage: emblemImage,
            layoutConfig: layoutConfig,
          };

          return jsonResponse({
            success: true,
            data: { training: updatedTraining },
          });
        }
      }

      return jsonResponse({ success: false, message: 'ไม่พบรายการอบรมที่ต้องการแก้ไข' });
    }

    if (action === 'updateTrainingStatus') {
      const trainingId = String(body.trainingId || '').trim();
      const status = String(body.status || 'OPEN') === 'CLOSED' ? 'CLOSED' : 'OPEN';
      const rows = sheets.trainingsSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === trainingId) {
          sheets.trainingsSheet.getRange(i + 1, 11).setValue(status);
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, message: 'ไม่พบรายการอบรมที่ต้องการแก้ไข' });
    }

    if (action === 'deleteTraining') {
      const trainingId = String(body.trainingId || '').trim();
      const rows = sheets.trainingsSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === trainingId) {
          sheets.trainingsSheet.deleteRow(i + 1);
          deleteAssetValue(sheets.assetsSheet, 'TPL_' + trainingId);
          deleteAssetValue(sheets.assetsSheet, 'EMB_' + trainingId);
          deleteAssetValue(sheets.assetsSheet, 'SIG_' + trainingId);
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, message: 'ไม่พบรายการอบรมที่ต้องการลบ' });
    }

    if (action === 'updateSettings') {
      const nextSettings = {
        nextSequence: Math.max(1, parseInt(body.nextSequence, 10) || 1),
        defaultPrefix: String(body.defaultPrefix || 'ตลศ.').trim(),
        defaultYear: String(body.defaultYear || getThaiCurrentYear()).trim(),
        numberDigits: Math.min(6, Math.max(2, parseInt(body.numberDigits, 10) || 4)),
        defaultEmblem: String(body.defaultEmblem || ''),
        publicAppUrl: String(body.publicAppUrl || '').trim(),
      };
      if (nextSettings.defaultEmblem.length > MAX_ASSET_CHARS) {
        return jsonResponse({
          success: false,
          message: 'ขนาดไฟล์ตราประจำกลุ่ม/โรงเรียนใหญ่เกินขีดจำกัด กรุณาลดขนาดภาพ',
        });
      }
      saveSettingsMap(sheets.settingsSheet, nextSettings, sheets.assetsSheet);
      return jsonResponse({
        success: true,
        data: { settings: nextSettings },
      });
    }

    if (action === 'issueCertificate') {
      const trainingId = String(body.trainingId || '').trim();
      const fullName = String(body.fullName || '').trim();
      const position = String(body.position || '').trim();
      const affiliation = String(body.affiliation || '').trim();

      if (!trainingId || !fullName || !position) {
        return jsonResponse({
          success: false,
          message: 'กรุณากรอกชื่อ-นามสกุล และตำแหน่งให้ครบถ้วน',
        });
      }

      const trainings = readTrainings(sheets.trainingsSheet, sheets.certSheet, sheets.assetsSheet);
      const training = trainings.find(function (t) {
        return t.trainingId === trainingId;
      });

      if (!training) {
        return jsonResponse({
          success: false,
          message: 'ไม่พบข้อมูลการอบรมสัมมนา',
        });
      }

      if (training.status === 'CLOSED') {
        return jsonResponse({
          success: false,
          message: 'รายการอบรมนี้ปิดการขอรับเกียรติบัตรแล้ว',
        });
      }

      // Check duplicate submission for same person in same training (ignore extra/missing whitespace)
      const normalizeNameKey = function (name) {
        return String(name || '').replace(/\s+/g, '').toLowerCase();
      };
      const targetNameKey = normalizeNameKey(fullName);
      const existingCerts = readCertificates(sheets.certSheet);
      const duplicate = existingCerts.find(function (c) {
        return c.trainingId === trainingId && normalizeNameKey(c.fullName) === targetNameKey;
      });

      if (duplicate) {
        duplicate.description = training.description;
        duplicate.trainingDate = training.trainingDate;
        duplicate.location = training.location;
        duplicate.signerName = training.signerName;
        duplicate.signerPosition = training.signerPosition;
        duplicate.templateMode = training.templateMode;
        duplicate.nameOffsetY = training.nameOffsetY;
        duplicate.layoutConfig = training.layoutConfig;

        const isAlreadyIssued =
          duplicate.approvalStatus !== 'PENDING' && Boolean(duplicate.certNumber);

        return jsonResponse({
          success: false,
          code: 'DUPLICATE_REGISTRATION',
          message: isAlreadyIssued
            ? 'ชื่อ-นามสกุล "' +
              duplicate.fullName +
              '" ได้ลงทะเบียนและออกเกียรติบัตรแล้ว (เลขที่ ' +
              duplicate.certNumber +
              ') ไม่สามารถลงทะเบียนซ้ำได้'
            : 'ชื่อ-นามสกุล "' +
              duplicate.fullName +
              '" ได้ลงทะเบียนไว้ในระบบแล้ว (อยู่ระหว่างรอแอดมินตรวจสอบ/ออกเกียรติบัตร) กรุณาอย่าส่งข้อมูลซ้ำ',
          data: {
            duplicate: duplicate,
            training: training,
          },
        });
      }

      // Save registration as PENDING for admin verification before issuing a certificate number
      const certId = 'REG-' + new Date().getTime() + '-' + Math.floor(Math.random() * 900 + 100);
      const submittedAt = new Date().toISOString();

      sheets.certSheet.appendRow([
        certId,
        '',
        0,
        training.trainingId,
        training.title,
        fullName,
        position,
        affiliation,
        submittedAt,
        'PENDING',
      ]);

      const pendingCert = {
        certId: certId,
        certNumber: '',
        runningSeq: 0,
        approvalStatus: 'PENDING',
        trainingId: training.trainingId,
        trainingTitle: training.title,
        fullName: fullName,
        position: position,
        affiliation: affiliation,
        issuedAt: submittedAt,
        description: training.description,
        trainingDate: training.trainingDate,
        location: training.location,
        signerName: training.signerName,
        signerPosition: training.signerPosition,
        signerSignature: training.signerSignature,
        certTemplate: training.certTemplate,
        templateMode: training.templateMode,
        nameOffsetY: training.nameOffsetY,
        emblemImage: training.emblemImage,
        layoutConfig: training.layoutConfig,
      };

      return jsonResponse({
        success: true,
        data: {
          certificate: pendingCert,
          training: training,
        },
      });
    }

    if (action === 'approveCertificate') {
      const rawIds = Array.isArray(body.certIds)
        ? body.certIds
        : body.certId
          ? [body.certId]
          : [];
      const targetIds = rawIds
        .map(function (id) {
          return String(id || '').trim();
        })
        .filter(Boolean);

      if (targetIds.length === 0) {
        return jsonResponse({
          success: false,
          message: 'ไม่พบรหัสรายชื่อที่ต้องการออกเกียรติบัตร',
        });
      }

      const trainings = readTrainings(sheets.trainingsSheet, sheets.certSheet);
      const trainingMap = {};
      trainings.forEach(function (t) {
        trainingMap[t.trainingId] = t;
      });

      const settings = getSettingsMap(sheets.settingsSheet);
      const rows = sheets.certSheet.getDataRange().getValues();
      const usedNumbers = {};
      for (let i = 1; i < rows.length; i++) {
        const num = String(rows[i][1] || '').trim();
        if (num) usedNumbers[num] = true;
      }

      let currentSeq = Math.max(1, settings.nextSequence);
      const issuedList = [];

      for (let i = 1; i < rows.length; i++) {
        const rowId = String(rows[i][0] || '').trim();
        if (targetIds.indexOf(rowId) === -1) continue;

        const existingNum = String(rows[i][1] || '').trim();
        const rawStatus = String(rows[i][9] || '').trim().toUpperCase();
        if (existingNum && rawStatus === 'ISSUED') {
          continue;
        }

        const tId = String(rows[i][3] || '').trim();
        const t = trainingMap[tId];
        const prefix = (t && t.certPrefix) || settings.defaultPrefix;
        const year = (t && t.certYear) || settings.defaultYear;

        let formattedNum = prefix
          ? prefix + ' ' + padRunningNumber(currentSeq, settings.numberDigits) + '/' + year
          : padRunningNumber(currentSeq, settings.numberDigits) + '/' + year;

        while (usedNumbers[formattedNum]) {
          currentSeq++;
          formattedNum = prefix
            ? prefix + ' ' + padRunningNumber(currentSeq, settings.numberDigits) + '/' + year
            : padRunningNumber(currentSeq, settings.numberDigits) + '/' + year;
        }

        usedNumbers[formattedNum] = true;
        const issuedAt = new Date().toISOString();

        sheets.certSheet.getRange(i + 1, 2, 1, 2).setValues([[formattedNum, currentSeq]]);
        sheets.certSheet.getRange(i + 1, 9, 1, 2).setValues([[issuedAt, 'ISSUED']]);

        issuedList.push({
          certId: rowId,
          certNumber: formattedNum,
          runningSeq: currentSeq,
          approvalStatus: 'ISSUED',
          trainingId: tId,
          trainingTitle: String(rows[i][4] || ''),
          fullName: String(rows[i][5] || ''),
          position: String(rows[i][6] || ''),
          affiliation: String(rows[i][7] || ''),
          issuedAt: issuedAt,
        });

        currentSeq++;
      }

      if (issuedList.length > 0) {
        settings.nextSequence = currentSeq;
        saveSettingsMap(sheets.settingsSheet, settings);
      }

      return jsonResponse({
        success: true,
        data: { certificates: issuedList },
      });
    }

    if (action === 'updateCertificate') {
      const certId = String(body.certId || '').trim();
      const certNumber = String(body.certNumber || '').trim();
      const fullName = String(body.fullName || '').trim();
      const position = String(body.position || '').trim();
      const affiliation = String(body.affiliation || '').trim();

      if (!certId || !fullName || !position) {
        return jsonResponse({
          success: false,
          message: 'กรุณากรอกชื่อ-นามสกุล และตำแหน่งให้ครบถ้วน',
        });
      }

      const rows = sheets.certSheet.getDataRange().getValues();
      // Ensure non-empty certNumber does not collide with another participant's certificate
      if (certNumber) {
        for (let i = 1; i < rows.length; i++) {
          const rowId = String(rows[i][0] || '').trim();
          const rowNum = String(rows[i][1] || '').trim();
          if (rowId && rowId !== certId && rowNum === certNumber) {
            return jsonResponse({
              success: false,
              message: 'เลขที่เกียรติบัตรนี้ถูกใช้งานโดยรายชื่ออื่นแล้ว',
            });
          }
        }
      }

      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim() === certId) {
          const rawStatus = String(rows[i][9] || '').trim().toUpperCase();
          const currentNum = String(rows[i][1] || '').trim();
          const isPending = rawStatus === 'PENDING' || (!rawStatus && !currentNum);
          const finalStatus = certNumber ? 'ISSUED' : isPending ? 'PENDING' : 'ISSUED';

          if (!isPending && !certNumber) {
            return jsonResponse({
              success: false,
              message: 'กรุณาระบุเลขที่เกียรติบัตร',
            });
          }

          const existingSeq = Number(rows[i][2] || 0);
          const matchDigits = certNumber.match(/(\d+)(?=\/|$)/);
          const nextSeq = certNumber
            ? matchDigits
              ? parseInt(matchDigits[1], 10) || existingSeq
              : existingSeq
            : 0;

          sheets.certSheet.getRange(i + 1, 2, 1, 2).setValues([[certNumber, nextSeq]]);
          sheets.certSheet.getRange(i + 1, 6, 1, 3).setValues([[fullName, position, affiliation]]);
          sheets.certSheet.getRange(i + 1, 10).setValue(finalStatus);

          return jsonResponse({
            success: true,
            data: {
              certificate: {
                certId: certId,
                certNumber: certNumber,
                runningSeq: nextSeq,
                approvalStatus: finalStatus,
                trainingId: String(rows[i][3] || ''),
                trainingTitle: String(rows[i][4] || ''),
                fullName: fullName,
                position: position,
                affiliation: affiliation,
                issuedAt: String(rows[i][8] || ''),
              },
            },
          });
        }
      }

      return jsonResponse({ success: false, message: 'ไม่พบข้อมูลเกียรติบัตรที่ต้องการแก้ไข' });
    }

    if (action === 'deleteCertificate') {
      const certId = String(body.certId || '').trim();
      if (!certId) {
        return jsonResponse({ success: false, message: 'ไม่พบรหัสเกียรติบัตรที่ต้องการลบ' });
      }
      const rows = sheets.certSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim() === certId) {
          sheets.certSheet.deleteRow(i + 1);
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, message: 'ไม่พบข้อมูลเกียรติบัตรที่ต้องการลบ' });
    }

    return jsonResponse({ success: false, message: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({
      success: false,
      message: 'เกิดข้อผิดพลาดในระบบ: ' + err.message,
    });
  } finally {
    lock.releaseLock();
  }
}
