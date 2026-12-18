# ANM-N7
Ứng dụng email mã hóa lai và ký số sử dụng RSA — Mã hóa lai, ký xác thực người gửi .

## 1. Giới thiệu
**ANM-N7 (ANM Mail)** là ứng dụng web mô phỏng và thực thi trao đổi thư điện tử bảo mật đầu-cuối ngay trên trình duyệt bằng **Web Crypto API**. Toàn bộ khóa riêng được sinh và bảo vệ cục bộ trên thiết bị người dùng, hướng tới ba mục tiêu cốt lõi của an toàn thông tin:

- **Tính bí mật (Confidentiality):** Nội dung thư và tệp đính kèm được mã hóa bằng `AES-256-GCM`, khóa phiên đối xứng được bọc bằng `RSA-OAEP`.
- **Tính toàn vẹn (Integrity):** Thẻ xác thực (Authentication Tag) cùng dữ liệu liên kết bổ sung (`AAD`) của `AES-GCM` kết hợp hàm băm `SHA-256` giúp phát hiện mọi thay đổi trái phép trên bản mã hoặc metadata.
- **Tính xác thực (Authentication):** Chữ ký số `RSA-PSS` giúp người nhận xác minh thư được tạo bởi khóa riêng tương ứng của người gửi và kiểm soát mức độ tin cậy của khóa công khai qua dấu vân tay (fingerprint).

## 2. Cơ chế mật mã áp dụng

| Thành phần | Thuật toán / Thông số | Vai trò |
| :--- | :--- | :--- |
| Mã hóa nội dung & tệp đính kèm | `AES-256-GCM` (Nonce 96-bit, Tag 128-bit, AAD) | Mã hóa dữ liệu nhanh và kiểm tra toàn vẹn bản mã + metadata |
| Trao đổi khóa phiên | `RSA-OAEP` (`SHA-256`, 2048 / 3072 bit) | Mã hóa khóa AES-256 ngẫu nhiên bằng khóa công khai người nhận |
| Ký số & xác minh | `RSA-PSS` (`SHA-256`, `saltLength: 32`) | Ký nội dung đã chuẩn hóa và xác thực nguồn gốc người gửi |
| Bảo vệ khóa riêng & sao lưu | `PBKDF2-SHA256` (120.000 vòng) + `AES-256-GCM` | Mã hóa khóa riêng khi lưu trên trình duyệt và khi xuất tệp `.anmkey` / `.asc` |

### Quy trình gửi (*Sign-then-Encrypt*)
1. Chuẩn hóa dữ liệu email (`from`, `to`, `subject`, `body`, `timestamp`, `attachments`) và băm `SHA-256`.
2. Ký số dữ liệu bằng khóa riêng `RSA-PSS` của người gửi.
3. Sinh khóa phiên `AES-256` và giá trị `Nonce` 96-bit ngẫu nhiên cho từng thư.
4. Mã hóa nội dung thư cùng chữ ký số bằng `AES-256-GCM` (gắn `AAD` chứa metadata người gửi, người nhận, thời gian và thuật toán).
5. Bọc khóa `AES-256` bằng khóa công khai `RSA-OAEP` của người nhận và đóng gói thành định dạng JSON / ASCII Armor (`-----BEGIN ANM-N7 HYBRID MESSAGE-----`).

### Quy trình nhận, giải mã & xác minh
1. Phân tích gói dữ liệu (`.json`, `.asc`, `.eml`) và kiểm tra cấu trúc trường mật mã bắt buộc.
2. Dùng khóa riêng `RSA-OAEP` của người nhận để giải mã khóa phiên `AES-256`.
3. Giải mã bản mã bằng `AES-256-GCM`, đồng thời kiểm tra Authentication Tag và `AAD`.
4. Đối chiếu tính nhất quán địa chỉ người nhận (`message.to === payload.recipient`).
5. Dùng khóa công khai `RSA-PSS` của người gửi (trong danh bạ tin cậy) để xác minh chữ ký số.

## 3. Tính năng giao diện (`Frontend/`)
- **Đăng nhập & tạo khóa (`AuthView`):** Khởi tạo hai cặp khóa `RSA-OAEP` và `RSA-PSS` (2048 hoặc 3072 bit), mở khóa kho khóa cục bộ bằng mật khẩu hoặc khôi phục từ bản sao lưu.
- **Hộp thư đến (`InboxView`):** Tìm kiếm toàn cục, lọc nhanh theo trạng thái (`Tất cả`, `Hợp lệ`, `Cảnh báo`), hiển thị trạng thái mã hóa/chữ ký và tải tệp đính kèm đã giải mã.
- **Kiểm tra xác thực chi tiết (`ReaderView`):** Trình kiểm tra 4 bước (giải mã khóa AES, giải mã nội dung, khớp băm SHA-256, xác thực chữ ký RSA-PSS), hiển thị vân tay khóa và gói JSON thô.
- **Soạn thư (`ComposeView`):** Hỗ trợ chọn liên hệ, đính kèm tệp, tùy chọn mã hóa lai & ký số, lưu nháp, sao chép hoặc tải gói JSON / `.asc`.
- **Nhập & giải mã email (`DecryptView`):** Dán hoặc tải tệp gói thư mã hóa để giải mã cục bộ, có sẵn các mẫu kiểm thử hợp lệ, lỗi nội dung và sai metadata AAD.
- **Quản lý khóa (`KeyManagerView`):** Xem vân tay khóa cá nhân, xuất gói khóa công khai, nhập khóa công khai của liên hệ và quản lý trạng thái tin cậy.
- **Sao lưu & khôi phục (`BackupRestoreView`):** Xuất tệp sao lưu mã hóa (`.anmkey` / `.asc`) kèm checksum `SHA-256` và khôi phục theo chế độ gộp hoặc thay thế.

## 4. Cấu trúc thư mục

```text
ANM/
├── Document/
│   └── Bcaotest.docx          # Tài liệu báo cáo và phân tích thiết kế hệ thống
├── GiaoDien/                  # Các bản mẫu giao diện HTML/Tailwind ban đầu
├── Frontend/                  # Ứng dụng web React + Vite + Tailwind CSS
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── components/        # AppShell, BrandLogo, Badge, VerificationInspector
│       ├── crypto/            # backup.js, encryption.js, keys.js, mail.js, signature.js, utils.js
│       ├── data/              # demoSeed.js (tạo dữ liệu mẫu bằng Web Crypto API)
│       ├── store/             # useMailStore.jsx (quản lý trạng thái & lưu trữ cục bộ)
│       └── views/             # AuthView, InboxView, ReaderView, ComposeView, DecryptView, KeyManagerView, BackupRestoreView
├── mail.js                    # Module tham chiếu quy trình Sign-then-Encrypt và giải mã/xác minh
└── README.md
```

## 5. Công nghệ sử dụng
- **Frontend:** React 19, Vite 6, Tailwind CSS 4
- **Mật mã học:** Web Crypto API (`crypto.subtle`, `crypto.getRandomValues`)
- **Môi trường phát triển:** Node.js (khuyến nghị phiên bản 20 trở lên)

## 6. Cài đặt và chạy cục bộ

```bash
# Di chuyển vào thư mục Frontend
cd Frontend

# Cài đặt các gói phụ thuộc
npm install

# Khởi chạy máy chủ phát triển (Vite)
npm run dev
```

Để đóng gói bản production:

```bash
cd Frontend
npm run build
npm run preview
```

## 7. Hướng dẫn sử dụng (Gửi email mã hóa, ký số & xác minh)

### Bước 1: Tạo tài khoản & cặp khóa RSA
1. Sau khi chạy `npm run dev`, mở địa chỉ hiển thị trên terminal (thường là `http://localhost:5173`).
2. Tại màn hình khởi tạo, nhập **Địa chỉ email**, **Tên hiển thị**, **Mật khẩu bảo vệ khóa riêng** và chọn độ dài khóa (`RSA-2048` hoặc `RSA-3072`).
3. Có thể tích **Khởi tạo kèm danh bạ và hộp thư mẫu** nếu muốn có sẵn dữ liệu kiểm thử.
4. Bấm **Tạo cặp khóa & đăng ký**. Hai cặp khóa `RSA-OAEP` (mã hóa) và `RSA-PSS` (ký số) được tạo trực tiếp trên trình duyệt; khóa riêng được mã hóa bằng mật khẩu và chỉ lưu cục bộ.

### Bước 2: Trao đổi & quản lý khóa công khai
1. Mở mục **Quản lý khóa RSA** ở thanh bên trái.
2. Bấm **Xuất khóa công khai** để sao chép JSON hoặc tải tệp `.json` gửi cho người khác.
3. Khi nhận được khóa công khai của đối tác, bấm **Nhập khóa công khai**, dán nội dung JSON hoặc PEM, kiểm tra dấu vân tay (fingerprint) và lưu ở trạng thái **Đã tin cậy**.

### Bước 3: Soạn, ký số & gửi email mã hóa
1. Bấm nút **Thư mới** để mở màn hình soạn thư.
2. Nhập email người nhận ở mục **Đến** (hoặc chọn nhanh từ danh bạ, chọn **Chính tôi** để tự gửi kiểm thử ngay).
3. Nhập **Tiêu đề**, **Nội dung** và có thể bấm **Đính kèm tệp** để gửi tệp được mã hóa cùng nội dung thư.
4. Tích chọn **Mã hóa lai (AES + RSA)** và **Ký số người gửi**.
5. Bấm **Mã hóa, ký & gửi**. Ứng dụng sẽ ký số nội dung trước (`RSA-PSS` + `SHA-256`), sau đó mã hóa nội dung và chữ ký bằng `AES-256-GCM` rồi bọc khóa phiên bằng `RSA-OAEP`.
6. Ngay sau khi gửi, bạn có thể bấm **Sao chép gói JSON**, **Sao chép khối .asc** hoặc **Tải gói .json** để gửi cho người nhận.

### Bước 4: Nhận, giải mã & xác minh chữ ký số
- **Trong Hộp thư đến:** Chọn một email bất kỳ để hệ thống tự động giải mã bằng khóa riêng `RSA-OAEP` của bạn và đối chiếu chữ ký với khóa công khai người gửi. Bấm **Chi tiết xác thực** để xem kiểm tra 4 bước (`Giải mã khóa AES`, `Giải mã nội dung`, `Băm nội dung SHA-256`, `Xác thực chữ ký RSA-PSS`).
- **Từ tệp hoặc văn bản bên ngoài:** Mở mục **Nhập & giải mã email**, tải tệp `.json`/`.asc` hoặc dán gói tin vào ô nhập rồi bấm **Giải mã & xác minh**. Bạn cũng có thể bấm 3 nút **Mẫu kiểm thử** (`Gói hợp lệ`, `Mẫu lỗi nội dung`, `Mẫu sai thông tin`) để kiểm chứng khả năng phát hiện giả mạo của `AES-GCM` và `AAD`.

### Bước 5: Sao lưu & khôi phục danh tính
1. Mở mục **Sao lưu & khôi phục**, chọn các thành phần cần xuất, chọn định dạng `.anmkey` hoặc `.asc`, nhập mật khẩu bảo vệ và bấm **Tạo & tải bản sao lưu**.
2. Để khôi phục trên máy khác hoặc khi đăng nhập lại, tải tệp sao lưu ở khung **Khôi phục từ bản sao lưu**, nhập mật khẩu giải mã, chọn chế độ **Gộp** hoặc **Thay thế** và bấm **Giải mã & khôi phục**.

