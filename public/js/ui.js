export const STYLE_META = {
  'box-ruby': { label: 'Hộp Nhung Đỏ', color: '#F43F5E', isOrnament: false },
  'box-champagne': { label: 'Hộp Champagne', color: '#FDE68A', isOrnament: false },
  'box-emerald': { label: 'Hộp Xanh Thông', color: '#10B981', isOrnament: false },
  'ornament-gold': { label: 'Quả Châu Vàng Ấm', color: '#FBBF24', isOrnament: true },
  'ornament-crimson': { label: 'Quả Châu Đỏ Ruby', color: '#FB7185', isOrnament: true },
};

export const GIFT_TYPES = {
  mystery: { emoji: '🎁', label: 'Hộp quà bí mật' },
  teddy: { emoji: '🧸', label: 'Gấu bông' },
  gaming: { emoji: '🎮', label: 'Gaming Gear' },
  cocoa: { emoji: '☕', label: 'Cốc giữ nhiệt / Socola nóng' },
  scarf: { emoji: '🧣', label: 'Khăn len / Áo ấm' },
  music: { emoji: '🎧', label: 'Tai nghe / Nhạc Noel' },
  cookie: { emoji: '🍪', label: 'Bánh quy gừng & Kẹo gậy' },
  letter: { emoji: '💌', label: 'Thiệp viết tay' },
};

export function createUI({ onSubmitGift, onSelectGiftFromList, onTriggerDoorsNoise }) {
  const guestCountEl = document.getElementById('guest-count');
  const giftCountEl = document.getElementById('gift-count');
  const giftsListEl = document.getElementById('gifts-list');
  const btnDoorsNoise = document.getElementById('btn-doors-noise');

  const giftsPanel = document.getElementById('gifts-panel');
  const btnTogglePanel = document.getElementById('btn-toggle-panel');
  const togglePanelText = document.getElementById('toggle-panel-text');
  const btnClosePanel = document.getElementById('btn-close-panel');

  const formModal = document.getElementById('gift-form-modal');
  const btnOpenForm = document.getElementById('btn-open-gift-modal');
  const btnCloseForm = document.getElementById('btn-close-form');
  const btnCancelForm = document.getElementById('btn-cancel-form');
  const giftForm = document.getElementById('gift-form');
  const formError = document.getElementById('form-error');
  const btnSubmitGift = document.getElementById('btn-submit-gift');

  const cardModal = document.getElementById('card-modal');
  const btnCloseCard = document.getElementById('btn-close-card');
  const cardGiftIcon = document.getElementById('card-gift-icon');
  const cardBadge = document.getElementById('card-style-badge');
  const cardGiftName = document.getElementById('card-gift-name');
  const cardWish = document.getElementById('card-wish');
  const cardSender = document.getElementById('card-sender');
  const cardTime = document.getElementById('card-time');

  const toastContainer = document.getElementById('toast-container');

  function setPanelOpen(open) {
    giftsPanel.classList.toggle('is-collapsed', !open);
    btnTogglePanel.setAttribute('aria-expanded', String(open));
    togglePanelText.textContent = open ? 'Thu gọn' : 'Danh sách quà';
  }

  btnTogglePanel.addEventListener('click', () => {
    const isCollapsed = giftsPanel.classList.contains('is-collapsed');
    setPanelOpen(isCollapsed);
  });

  btnClosePanel.addEventListener('click', () => setPanelOpen(false));

  if (btnDoorsNoise && typeof onTriggerDoorsNoise === 'function') {
    btnDoorsNoise.addEventListener('click', () => {
      onTriggerDoorsNoise();
    });
  }

  function openFormModal() {
    formError.hidden = true;
    formModal.hidden = false;
    setTimeout(() => {
      document.getElementById('input-sender')?.focus();
    }, 60);
  }

  function closeFormModal() {
    formModal.hidden = true;
  }

  btnOpenForm.addEventListener('click', openFormModal);
  btnCloseForm.addEventListener('click', closeFormModal);
  btnCancelForm.addEventListener('click', closeFormModal);

  formModal.addEventListener('click', (e) => {
    if (e.target === formModal) closeFormModal();
  });

  giftForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;

    const formData = new FormData(giftForm);
    const payload = {
      sender: String(formData.get('sender') || '').trim(),
      giftType: String(formData.get('giftType') || 'mystery'),
      style: String(formData.get('style') || 'box-ruby'),
      giftName: String(formData.get('giftName') || '').trim(),
      wish: String(formData.get('wish') || '').trim(),
    };

    if (!payload.sender || !payload.giftName || !payload.wish) {
      formError.textContent = 'Vui lòng nhập đầy đủ tên, món quà và lời chúc.';
      formError.hidden = false;
      return;
    }

    btnSubmitGift.disabled = true;
    const originalText = btnSubmitGift.textContent;
    btnSubmitGift.textContent = 'Đang gửi...';

    try {
      const result = await onSubmitGift(payload);
      if (result?.ok) {
        giftForm.reset();
        closeFormModal();
      } else {
        formError.textContent = result?.error || 'Không thể gửi quà lúc này.';
        formError.hidden = false;
      }
    } finally {
      btnSubmitGift.disabled = false;
      btnSubmitGift.textContent = originalText;
    }
  });

  function openCardModal(gift) {
    const meta = STYLE_META[gift.style] || STYLE_META['box-ruby'];
    const typeInfo = GIFT_TYPES[gift.giftType] || GIFT_TYPES.mystery;
    cardGiftIcon.textContent = typeInfo.emoji;
    cardBadge.textContent = `${typeInfo.label} · ${meta.label}`;
    cardGiftName.textContent = gift.giftName;
    cardWish.textContent = gift.wish;
    cardSender.textContent = gift.sender;

    if (gift.createdAt) {
      try {
        const dt = new Date(gift.createdAt);
        cardTime.textContent = dt.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        });
      } catch {
        cardTime.textContent = '';
      }
    } else {
      cardTime.textContent = '';
    }

    cardModal.hidden = false;
  }

  function closeCardModal() {
    cardModal.hidden = true;
  }

  btnCloseCard.addEventListener('click', closeCardModal);
  cardModal.addEventListener('click', (e) => {
    if (e.target === cardModal) closeCardModal();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeFormModal();
      closeCardModal();
    }
  });

  function updateGuestCount(count) {
    guestCountEl.textContent = String(count);
  }

  function renderGiftsList(gifts) {
    giftCountEl.textContent = String(gifts.length);
    giftsListEl.innerHTML = '';

    // Show newest first in the list
    const reversed = [...gifts].reverse();
    for (const gift of reversed) {
      const meta = STYLE_META[gift.style] || STYLE_META['box-ruby'];
      const typeInfo = GIFT_TYPES[gift.giftType] || GIFT_TYPES.mystery;
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gift-list-item';

      const swatch = document.createElement('span');
      swatch.className = 'gift-list-swatch';
      swatch.textContent = typeInfo.emoji;
      swatch.style.backgroundColor = `${meta.color}22`;
      swatch.style.borderColor = `${meta.color}66`;

      const info = document.createElement('div');
      info.className = 'gift-list-info';

      const nameEl = document.createElement('div');
      nameEl.className = 'gift-list-name';
      nameEl.textContent = gift.giftName;

      const senderEl = document.createElement('div');
      senderEl.className = 'gift-list-sender';
      senderEl.textContent = `Từ ${gift.sender}`;

      info.appendChild(nameEl);
      info.appendChild(senderEl);
      btn.appendChild(swatch);
      btn.appendChild(info);

      btn.addEventListener('click', () => {
        if (window.innerWidth <= 640) {
          setPanelOpen(false);
        }
        onSelectGiftFromList(gift);
      });

      li.appendChild(btn);
      giftsListEl.appendChild(li);
    }
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 320);
    }, 3600);
  }

  return {
    openCardModal,
    updateGuestCount,
    renderGiftsList,
    showToast,
  };
}
