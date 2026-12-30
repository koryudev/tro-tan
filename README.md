# Tro Tàn

ARPG gothic góc nhìn từ trên xuống, chạy trong trình duyệt, không cần cài. Tên tạm.

Sáu nhân vật, 180 kỹ năng, 24 ngọc bổ trợ, Vòng Tàn 253 nút, 16 món độc bản, 5 khu, 5 trùm, 4 độ khó. Toàn bộ giao diện là tiếng Việt.

## Chạy

```bash
npm install
npm run dev        # mở đường dẫn Vite in ra, thường là http://localhost:5173
```

Bản đóng gói: `npm run build`, rồi `npm run preview`.

Cần trình duyệt có WebGL 2. Đã thử trên Chrome.

## Điều khiển

| Phím | Việc |
|---|---|
| WASD hoặc mũi tên | Di chuyển |
| Chuột | Ngắm |
| Chuột trái, chuột phải, Q, E, R, F | Sáu ô kỹ năng |
| Shift hoặc chuột giữa | Né |
| 1, 2 | Bình máu, bình mana |
| Space | Tương tác, đứng dậy sau khi chết |
| I, K, T, M hoặc Tab | Túi đồ, kỹ năng, Vòng Tàn, bản đồ |
| Esc | Cài đặt, đóng bảng |
| Con lăn | Phóng gần, xa |

Trò chơi tự lưu vào trình duyệt (`localStorage`). Tải lại trang là chơi tiếp.

## Kiểm thử

```bash
npm run typecheck
npm test                                  # luật chơi: sát thương, đồ, Vòng Tàn, lưu và nạp, 180 kỹ năng
node tools/bot.ts 0 1 5                   # bot chơi không hình: lớp, độ khó, số khu
npm run build && npm run e2e              # đi trọn vòng bằng chuột phím thật trên bản đóng gói; thêm: số khu, lớp, độ khó
node tools/skills.mjs /tmp/anh 0,1 1      # dùng từng kỹ năng trong trình duyệt; cần npm run dev -- --port 5199
node tools/parts.mjs                      # sự kiện, chết, Kết Tàn, lọc đồ, âm thanh; cần cổng 5199
node tools/fps.mjs 40 1920 1080 10        # khung hình khi có 40 quái; cũng cần cổng 5199
```

`tools/film.mjs` cho bot chơi thật trong trang rồi quay phim hoặc chụp ảnh. `tools/seq.mjs` cắt một đòn thành chuỗi khung.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/data` | Lớp, kỹ năng, ngọc, đồ, quái, khu, Vòng Tàn. Thêm nội dung thường chỉ sửa ở đây |
| `src/sim` | Luật chơi thuần TypeScript, không biết gì về hình ảnh |
| `src/view` | Dựng hình three.js: địa hình, nhân vật, hiệu ứng, máy quay, hậu kỳ |
| `src/ui` | Giao diện HTML/CSS |
| `src/audio.ts` | Âm thanh và nhạc sinh bằng mã |
| `tools` | Dựng tài sản, bot, quay phim, đo khung hình |
| `docs` | Định hướng hình ảnh, nguồn tài sản, ảnh chụp |

## Vì sao chọn bộ này

- **three.js, không dùng engine lớn.** Trò chơi cần tải nhanh qua một đường dẫn và cần tự viết shader cho đòn chém, vùng báo đòn, tro tan. three.js nhẹ và cho can thiệp thẳng vào shader.
- **Tách luật chơi khỏi hình ảnh.** `src/sim` chạy được trong Node, nên 180 kỹ năng và cả ván chơi kiểm thử được trong vài giây. Hình ảnh chỉ đọc trạng thái và nhận sự kiện.
- **Kỹ năng là dữ liệu.** Mỗi kỹ năng ghép từ các mảnh như vung, nổ, đạn, lao, gọi quân. Ngọc bổ trợ sửa các mảnh đó, nên đổi được cách đánh chứ không chỉ cộng số.
- **Hoạt ảnh bẻ thời gian quanh điểm chạm.** Sát thương, tiếng, tia lửa và rung màn hình cùng xảy ra ở một mốc.
- **Nhiều nhân vật trong một lượt vẽ.** Xương của mọi quái nằm chung một texture, nên đám đông vẫn ít lệnh vẽ.
- **HTML cho giao diện.** Chữ Việt có dấu sắc nét, phông kèm sẵn nên máy nào cũng hiện giống nhau.

## Dựng lại tài sản

Không cần để chơi. Mô hình gốc không nằm trong repo; nguồn từng thứ ở [docs/ASSETS.md](docs/ASSETS.md).

```bash
npm run assets:models          # cần Blender và tệp gốc trong RAW
node tools/build-props.mjs
```
