# 🎄 Xmas Tree Party — Cozy Nordic 3D (LAN Edition)

Ứng dụng Web Giáng sinh 3D chạy mạng nội bộ (LAN) để tổ chức tiệc cùng bạn bè. Mọi người dùng điện thoại hoặc laptop trong cùng Wi-Fi có thể gửi **hộp quà 3D / quả châu** kèm **lời chúc** lên cây thông theo thời gian thực.

## ✨ Điểm nổi bật

- **Thẩm mỹ Cozy Nordic / Editorial**: Bầu trời đêm mùa đông sâu thẳm, sương mù chiều sâu (`FogExp2`), tuyết rơi parallax 3 lớp, font chữ **Cormorant Garamond** & **Plus Jakarta Sans**, giao diện kính mờ tối giản có thể thu gọn.
- **Cây thông 3D nghệ thuật (Three.js)**: Hàng nghìn hạt ánh sáng ấm xoay chậm, ngôi sao 3D phát sáng trên đỉnh, điều khiển mượt trên cả chuột và cảm ứng điện thoại (`OrbitControls`).
- **Đồng bộ thời gian thực (Socket.io)**: Quà và quả châu xuất hiện ngay lập tức kèm nhãn tên nổi trên màn hình của tất cả mọi người, lưu bền vững vào `data/gifts.json`.
- **Pháo hoa hạt ánh sáng**: Chạm vào bất kỳ hộp quà hoặc quả châu nào để mở thiệp chúc mừng và hiệu ứng pháo hoa 3D.

---

## 🚀 Cách chạy trên Arch Linux / Linux

1. Đảm bảo đã cài **Node.js** & **npm**:
   ```bash
   sudo pacman -S nodejs npm
   ```
2. Tải repo và khởi chạy bằng script:
   ```bash
   git clone https://github.com/Tabbythecoder/XMAS-TREE-PARTY.git
   cd XMAS-TREE-PARTY
   ./start_linux.sh
   ```
   *(Script tự động kiểm tra Node.js, chạy `npm install` nếu cần, in địa chỉ IP LAN và khởi động server ở cổng `3000`.)*

---

## 🪟 Cách chạy trên Windows

1. Cài đặt **Node.js (LTS)** từ [nodejs.org](https://nodejs.org/).
2. Tải hoặc `git clone` thư mục dự án về máy.
3. Nhấp đúp chuột vào file **`start_windows.bat`**.
4. Terminal sẽ tự cài đặt thư viện (lần đầu) và in ra địa chỉ LAN dạng `http://192.168.x.x:3000`.
5. Bạn bè cùng mạng Wi-Fi chỉ cần mở trình duyệt điện thoại và truy cập địa chỉ LAN đó.

> **Lưu ý tường lửa (Firewall):**
> - Trên Windows, nếu có thông báo Windows Defender Firewall khi chạy lần đầu, hãy chọn **Allow access** cho Private/Public networks.
> - Trên Arch Linux (nếu bật `ufw` hoặc `firewalld`), hãy mở cổng `3000/tcp`.
