# Spine Viewer

Trang web tĩnh để xem file export Spine trong trình duyệt. Chọn bộ `.json` hoặc `.skel`, `.atlas` và toàn bộ ảnh texture (`.png`, `.webp`, `.jpg`) đi cùng. Có thể kéo thả nhiều file hoặc chọn cả thư mục. Chọn runtime đúng với phiên bản Spine Editor đã export.

## Chạy trên GitHub Pages

1. Đưa `index.html`, `style.css`, `app.js` và `README.md` lên repository GitHub.
2. Vào **Settings → Pages**, chọn nhánh chứa file và thư mục `/ (root)`.
3. Mở URL GitHub Pages, chọn file asset Spine để xem.

Runtime Spine được tải từ UNPKG theo phiên bản đã chọn, nên trang cần có kết nối Internet. Asset được đọc trong trình duyệt và không gửi lên server. Web Player chính thức hỗ trợ skeleton JSON và binary cùng atlas; một số export hoặc phiên bản không tương thích có thể không mở được.

Tham khảo: [Spine Web Player](https://esotericsoftware.com/spine-player).
