/**
 * Script tự động lấy URL ngrok hiện tại (từ file temp hoặc API local)
 * và cập nhật VNPAY_IPN_URL + VNPAY_RETURN_URL trong .env
 * NestJS có setGlobalPrefix('api') → paths: /api/payment/vnpay-ipn, /api/payment/vnpay-return
 */
const fs = require('fs');
const path = require('path');
const http = require('http');

const ENV_PATH = path.join(__dirname, '..', '.env');
const TEMP_NGROK_PATH = path.join(__dirname, '..', 'temp_ngrok.json');

function getNgrokUrlFromApi() {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:4040/api/tunnels', (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          const data = JSON.parse(raw);
          const tunnel = data.tunnels?.find((t) => t.proto === 'https') ?? data.tunnels?.[0];
          if (!tunnel) return reject(new Error('Khong tim thay tunnel HTTPS'));
          resolve(tunnel.public_url.replace(/\/$/, ''));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function getNgrokUrlSync() {
  try {
    const raw = fs.readFileSync(TEMP_NGROK_PATH, 'utf-8');
    const data = JSON.parse(raw);
    const tunnel = data.tunnels?.find((t) => t.proto === 'https') ?? data.tunnels?.[0];
    if (!tunnel) throw new Error('Khong tim thay tunnel HTTPS');
    return tunnel.public_url.replace(/\/$/, '');
  } catch {
    return null;
  }
}

function getNgrokUrl() {
  const fromFile = getNgrokUrlSync();
  if (fromFile) return fromFile;
  throw new Error(
    'Khong doc duoc URL tu temp_ngrok.json. Hay chay ngrok http 3001 truoc, sau do chay lai script nay.',
  );
}

function updateEnv(ngrokUrl) {
  if (!fs.existsSync(ENV_PATH)) {
    console.error('❌ Khong tim thay file .env');
    process.exit(1);
  }

  let envContent = fs.readFileSync(ENV_PATH, 'utf-8');

  const ipnUrl = `${ngrokUrl}/api/payment/vnpay-ipn`;
  const returnUrl = `${ngrokUrl}/api/payment/vnpay-return`;

  if (envContent.match(/VNPAY_IPN_URL=.*/)) {
    envContent = envContent.replace(/VNPAY_IPN_URL=.*/, `VNPAY_IPN_URL=${ipnUrl}`);
  } else {
    envContent += `\nVNPAY_IPN_URL=${ipnUrl}`;
  }

  if (envContent.match(/VNPAY_RETURN_URL=.*/)) {
    envContent = envContent.replace(/VNPAY_RETURN_URL=.*/, `VNPAY_RETURN_URL=${returnUrl}`);
  } else {
    envContent += `\nVNPAY_RETURN_URL=${returnUrl}`;
  }

  fs.writeFileSync(ENV_PATH, envContent, 'utf-8');

  console.log('✅ Da cap nhat .env thanh cong!');
  console.log(`   IPN URL    : ${ipnUrl}`);
  console.log(`   RETURN URL : ${returnUrl}`);
  console.log('');
  console.log('📋 Nho cap nhat URL nay vao VNPay Sandbox Dashboard neu can.');
}

async function main() {
  let ngrokUrl = getNgrokUrlSync();
  if (!ngrokUrl) {
    try {
      ngrokUrl = await getNgrokUrlFromApi();
    } catch (err) {
      console.error('❌ Loi lay ngrok URL:', err.message);
      console.error('   Chay ngrok truoc: ngrok http 3001');
      process.exit(1);
    }
  }
  updateEnv(ngrokUrl);
}

main();
