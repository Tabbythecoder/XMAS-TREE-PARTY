const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const DATA_DIR = path.join(__dirname, 'data');
const GIFTS_FILE = path.join(DATA_DIR, 'gifts.json');

const VALID_STYLES = new Set([
  'box-ruby',
  'box-champagne',
  'box-emerald',
  'ornament-gold',
  'ornament-crimson',
]);

const VALID_GIFT_TYPES = new Set([
  'mystery',
  'teddy',
  'gaming',
  'cocoa',
  'scarf',
  'music',
  'cookie',
  'letter',
]);

const SAMPLE_GIFTS = [
  {
    id: 'seed-1',
    sender: 'Minh Anh',
    style: 'box-champagne',
    giftType: 'scarf',
    giftName: 'Khăn len Cashmere & Trà quế',
    wish: 'Chúc cả nhóm một mùa Giáng sinh thật ấm áp, bình an và luôn rạng rỡ như ánh đèn đêm nay.',
    createdAt: '2026-12-24T18:00:00.000Z',
  },
  {
    id: 'seed-2',
    sender: 'Hoàng Nam',
    style: 'box-ruby',
    giftType: 'music',
    giftName: 'Đĩa than Jazz mùa đông',
    wish: 'Mong năm mới mọi dự định đều suôn sẻ, deadline nhẹ nhàng và cuối tuần luôn có lý do để tụ họp!',
    createdAt: '2026-12-24T18:15:00.000Z',
  },
  {
    id: 'seed-3',
    sender: 'Thảo Vy',
    style: 'ornament-gold',
    giftType: 'letter',
    giftName: 'Thiệp ước nguyện đêm Noel',
    wish: 'Gửi ngàn lời chúc may mắn đến mọi người đang có mặt trong bữa tiệc tối nay. Merry Christmas!',
    createdAt: '2026-12-24T18:30:00.000Z',
  },
  {
    id: 'seed-4',
    sender: 'Đức Khải',
    style: 'box-emerald',
    giftType: 'cocoa',
    giftName: 'Cốc giữ nhiệt & Socola nóng',
    wish: 'Chúc mọi người luôn giữ được ngọn lửa đam mê, sức khỏe dồi dào và thật nhiều niềm vui nhỏ mỗi ngày.',
    createdAt: '2026-12-24T18:45:00.000Z',
  },
  {
    id: 'seed-5',
    sender: 'Bảo Ngọc',
    style: 'box-ruby',
    giftType: 'cookie',
    giftName: 'Hộp bánh quy gừng & Kẹo gậy',
    wish: 'Ngọt ngào như bánh gừng, ấm áp như tách cacao — chúc mọi người một đêm tiệc thật nhiều tiếng cười!',
    createdAt: '2026-12-24T19:00:00.000Z',
  },
];

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(GIFTS_FILE)) {
    fs.writeFileSync(GIFTS_FILE, JSON.stringify(SAMPLE_GIFTS, null, 2), 'utf8');
  }
}

function loadGifts() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(GIFTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    fs.writeFileSync(GIFTS_FILE, JSON.stringify(SAMPLE_GIFTS, null, 2), 'utf8');
    return [...SAMPLE_GIFTS];
  } catch (err) {
    console.error('[Data] Failed to read gifts.json, restoring sample gifts:', err.message);
    fs.writeFileSync(GIFTS_FILE, JSON.stringify(SAMPLE_GIFTS, null, 2), 'utf8');
    return [...SAMPLE_GIFTS];
  }
}

function saveGifts(gifts) {
  ensureDataFile();
  const tmpFile = `${GIFTS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(gifts, null, 2), 'utf8');
  fs.renameSync(tmpFile, GIFTS_FILE);
}

function sanitizeText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function getLanIPv4Addresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];

  for (const [name, netList] of Object.entries(interfaces)) {
    if (!Array.isArray(netList)) continue;
    for (const net of netList) {
      const isIPv4 = net.family === 'IPv4' || net.family === 4;
      if (isIPv4 && !net.internal) {
        addresses.push({ name, address: net.address });
      }
    }
  }

  // Prioritize common private LAN ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  addresses.sort((a, b) => {
    const score = (ip) => {
      if (ip.startsWith('192.168.')) return 0;
      if (ip.startsWith('10.')) return 1;
      if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 2;
      return 3;
    };
    return score(a.address) - score(b.address);
  });

  return addresses;
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let gifts = loadGifts();

app.get('/api/gifts', (_req, res) => {
  res.json(gifts);
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', count: gifts.length });
});

function broadcastGuestCount() {
  io.emit('guests:count', io.engine.clientsCount);
}

io.on('connection', (socket) => {
  socket.emit('gifts:init', gifts);
  broadcastGuestCount();

  socket.on('gift:create', (payload, callback) => {
    try {
      const sender = sanitizeText(payload?.sender, 32);
      const giftName = sanitizeText(payload?.giftName, 60);
      const wish = sanitizeText(payload?.wish, 260);
      const style = VALID_STYLES.has(payload?.style) ? payload.style : 'box-ruby';
      const giftType = VALID_GIFT_TYPES.has(payload?.giftType) ? payload.giftType : 'mystery';

      if (!sender || !giftName || !wish) {
        if (typeof callback === 'function') {
          callback({ ok: false, error: 'Vui lòng điền đầy đủ tên, món quà và lời chúc.' });
        }
        return;
      }

      const newGift = {
        id: crypto.randomUUID ? crypto.randomUUID() : `gift-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        sender,
        style,
        giftType,
        giftName,
        wish,
        createdAt: new Date().toISOString(),
      };

      gifts.push(newGift);
      saveGifts(gifts);

      io.emit('gift:added', newGift);

      if (typeof callback === 'function') {
        callback({ ok: true, gift: newGift });
      }
    } catch (err) {
      console.error('[Socket] Error creating gift:', err);
      if (typeof callback === 'function') {
        callback({ ok: false, error: 'Không thể lưu quà lúc này. Vui lòng thử lại.' });
      }
    }
  });

  socket.on('disconnect', () => {
    broadcastGuestCount();
  });
});

server.listen(PORT, HOST, () => {
  const lanAddresses = getLanIPv4Addresses();
  console.log('\n======================================================');
  console.log('   🎄 XMAS TREE PARTY — Cozy Nordic LAN Edition 🎄');
  console.log('======================================================');
  console.log(`   Local:   http://localhost:${PORT}`);
  if (lanAddresses.length > 0) {
    lanAddresses.forEach((item, idx) => {
      const tag = idx === 0 ? 'LAN (Share with friends)' : `LAN (${item.name})`;
      console.log(`   ${tag}: http://${item.address}:${PORT}`);
    });
  } else {
    console.log('   LAN:     Không tìm thấy IP mạng nội bộ (kiểm tra Wi-Fi/LAN)');
  }
  console.log(`   Loaded:  ${gifts.length} món quà & lời chúc trong data/gifts.json`);
  console.log('======================================================\n');
});
