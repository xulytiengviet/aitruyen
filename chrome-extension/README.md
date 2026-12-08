# AI Truyện Studio 0.1.0 · Chrome Extension

Dashboard độc lập, Manifest V3, không npm build, không CDN, không tài khoản trung gian. Tham chiếu chức năng SonicVale / 音谷 (https://github.com/xcLee001/SonicVale), giữ nguyên dự án gốc trong repository. Mã extension phát hành cùng giấy phép AGPL-3.0 của repository (../LICENSE).

## Cài đặt trên Windows / macOS / Linux

1. Tải ZIP của repository: https://github.com/xulytiengviet/aitruyen/archive/refs/heads/master.zip và giải nén.
2. Mở Chrome, nhập chrome://extensions vào thanh địa chỉ.
3. Bật Developer mode (Chế độ dành cho nhà phát triển), chọn Load unpacked (Tải tiện ích đã giải nén).
4. Chọn đúng thư mục aitruyen-master/chrome-extension chứa manifest.json, không chọn thư mục gốc hoặc tệp ZIP.
5. Ghim AI Truyện Studio và bấm biểu tượng để mở dashboard. Khi cập nhật, giải nén phiên bản mới, giữ nguyên đường dẫn thư mục và bấm Reload; sao lưu JSON trước. Chưa phát hành Chrome Web Store.

## Dùng ngay

- Truyện mẫu hoặc nhập TXT UTF-8, tách đoạn offline. Tách theo dòng, dấu ngoặc kép, dấu gạch thoại trong dòng và độ dài tối đa 420 ký tự Unicode, không phải bộ phân tích ngữ nghĩa hoàn chỉnh.
- Mở Kết nối API. DeepSeek mặc định https://api.deepseek.com/chat/completions, model deepseek-flash; lấy khóa tại https://platform.deepseek.com/api_keys. Có thể đổi model. Lưu và cấp quyền host rồi kiểm tra.
- VieNeu Cloud mặc định https://api.vieneu.io/api/v1/audio/speech, model vieneu-v4; nhập API key của chính bạn. Tài liệu https://docs.vieneu.io/vi/docs/cloud-api/openai-compatible/. Vai không có voice ID dùng giọng mặc định của server. Tải danh sách giọng và điền ID vào thư viện nhân vật.
- AI phân vai dùng JSON Output, xử lý theo lô 18 đoạn, dùng tên vai đã biết; chỉ thay nhãn, không thay text. Mỗi đoạn được chỉnh tay: vai, lời, cảm xúc, cường độ, engine.
- Tạo audio từng đoạn hoặc hàng đợi cả chương; audio WAV lưu IndexedDB, kiểm tra cache bằng chữ ký cấu hình và nội dung. Nghe và tải từng đoạn hoặc ghép WAV mono 24 kHz (giới hạn 30 phút/chương, khoảng nghỉ 150ms).
- Khi offline, vẫn biên tập, nghe audio đã tạo, sao lưu. Với tùy chọn tiếp tục bật, hàng đợi đang chờ của chương hiện tại tiếp tục khi dashboard đang mở và trình duyệt báo online. Không tự chạy khi đóng dashboard; mở lại và nhấn tạo audio còn thiếu. Không đồng bộ truyện lên GitHub hay cloud; sao lưu JSON thủ công, không chứa khóa API hay audio. TTS local vẫn yêu cầu engine local chạy; batch hiện kiểm tra navigator.onLine.
- Không có cơ chế trộn nhiều dự án trong một profile ở v0.1; nhiều chương chia sẻ vai. Sao lưu trước khi thay dự án. Nên dùng một tab studio; tránh nhiều tab sửa đồng thời.

## Cảm xúc / IndexTTS-2

VieNeu Cloud v4 bỏ tham số emotion tổng quát; nhãn cảm xúc vẫn lưu ở timeline nhưng không gửi tham số bị bỏ qua. Không khẳng định VieNeu có điều khiển cảm xúc IndexTTS. IndexTTS-2 có thể điều khiển emo_text / emo_alpha; chất lượng tiếng Việt phải thử riêng, không cam kết hỗ trợ bản địa.

Gateway tùy chọn: dùng môi trường Python và checkpoint IndexTTS-2 theo https://github.com/index-tts/index-tts; chép index-gateway.py vào thư mục upstream dưới tên index_gateway.py, cài fastapi uvicorn nếu thiếu, tạo thư mục voices với WAV có quyền sử dụng, ví dụ an.wav. Chạy từ thư mục upstream:

    python -m uvicorn index_gateway:app --host 127.0.0.1 --port 8002

Có thể đặt INDEX_MODEL_DIR, INDEX_VOICE_DIR, INDEX_API_KEY bằng biến môi trường. Endpoint mặc định http://127.0.0.1:8002/synthesize. Trong Studio, gán Index voice ID "an" (không có .wav). Gateway mẫu nhận JSON text, voice, emotion, strength và trả RIFF WAV. Không phơi gateway trực tiếp ra Internet; nếu tự triển khai remote phải dùng HTTPS và xác thực. API upstream có thể thay đổi; gateway chưa được chạy với checkpoint thật. Chỉ sử dụng giọng có quyền.

## Bảo mật và quyền riêng tư

Không có API key trong mã. Khóa lưu chrome.storage.local (không mã hóa riêng, không Chrome Sync); không được bảo vệ trước người có quyền truy cập profile/máy. Không gửi khóa qua redirect. Quyền host tùy chọn được xin khi lưu endpoint; chỉ HTTPS hoặc HTTP localhost/127.0.0.1. Nếu đổi endpoint, kiểm tra host và nhập khóa thích hợp; API có thể tính phí. Nội dung gửi tới provider khi yêu cầu phân vai/sinh audio; không có telemetry của extension. Xóa khóa trong dashboard, thu hồi quyền site bằng Chrome và thu hồi khóa tại provider khi cần. Không tải code từ mạng.

## Kiểm tra

Node 22+: `node --check studio.js` (ES module syntax; hoặc `node --input-type=module --check < studio.js`), `node test-core.mjs`. Kiểm thử thủ công: Load unpacked, nhập demo, tách offline, cấu hình API, phân vai, gán giọng, sinh audio, sửa đoạn (cache phải mất hiệu lực), tắt/bật mạng, xuất WAV, backup/restore. Cần API key thực và trình duyệt để kiểm thử end-to-end. Không tuyên bố đã kiểm thử Chrome/giọng thật.

## Giới hạn

Chưa có MP3, EPUB/PDF, đồng bộ đa thiết bị, editor waveform, bảo mật pentest, chạy nền khi đóng dashboard hoặc chứng nhận Chrome Web Store. Không cung cấp model weights trong extension. VieNeu mã nguồn mở on-device và dịch vụ Cloud v4 là hai sản phẩm khác nhau; xem giấy phép và điều khoản riêng.
