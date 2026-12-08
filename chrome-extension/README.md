# AI Truyện Studio 1.0.0 — Audiobook production

## Tải và cài đặt
Tải https://github.com/xulytiengviet/aitruyen/archive/refs/heads/master.zip, giải nén. Chrome 120+ → chrome://extensions → Developer mode → Load unpacked → chọn chrome-extension chứa manifest.json. Ghim biểu tượng. Nâng cấp từ v0.1: giữ nguyên đường dẫn thư mục extension, ghi đè mã, Reload. Sao lưu JSON trước. Chrome dùng ID extension theo đường dẫn/profile; không xóa extension nếu muốn giữ audio. Không cần npm, CDN, máy chủ trung gian. Bổ sung quyền unlimitedStorage cho audio và nhiều sách; dữ liệu vẫn giới hạn dung lượng đĩa. Một tab writer tránh ghi đè.

## Quy trình sản xuất
1. Tạo sách, nhập TXT UTF-8, DOCX (paragraph text), EPUB không DRM (XHTML theo spine). DOCX không giữ layout, hình, footnote; EPUB không hỗ trợ mọi biến thể/DRM. PDF văn bản: tools/audiobook.py extract; PDF scan cần OCR riêng. Chia chương theo heading hoặc thủ công.
2. Tách đoạn offline; DeepSeek phân vai theo batch, JSON validation, hồ sơ/biệt danh nhân vật và 4 đoạn trước làm ngữ cảnh. Không sửa nội dung gốc. Người dùng duyệt vai/cảm xúc, gán voice ID. Vai xuyên chương trong từng sách.
3. Từ điển phát âm: mỗi dòng từ gốc = cách đọc, thay thế từ nguyên vẹn khi gọi TTS. Không thay phụ đề. Đây không phải tích hợp CVNSS4.0/Bila-G2P/KiFa.
4. Kết nối API: DeepSeek https://api.deepseek.com/chat/completions (deepseek-flash mặc định, có thể đổi); VieNeu https://api.vieneu.io/api/v1/audio/speech (vieneu-v4 mặc định, voice ID tùy nhà cung cấp). Nhập khóa của bạn, lưu, cấp quyền và test. https://platform.deepseek.com/api_keys · https://docs.vieneu.io/vi/. Cảm xúc VieNeu v4 chỉ là metadata, không tuyên bố hỗ trợ emotion. IndexTTS-2 gateway mẫu index-gateway.py nhận text/voice/emotion/strength, xem mục dưới.
5. Tạo hàng đợi, lưu WAV IndexedDB, bỏ qua audio hợp lệ. Localhost có thể chạy offline nếu backend hoạt động; mạng cloud trở lại tự tiếp tục khi tùy chọn bật, tab mở. Không chạy nền khi đóng tab. Chỉnh lời/giọng/cảm xúc/từ điển làm cache cũ mất hiệu lực. Không tự đồng bộ truyện lên GitHub.
6. Chỉnh thứ tự, cắt đầu/cuối, gain, khoảng nghỉ, nghe bản đã chỉnh, waveform đỉnh mẫu. Chọn peak -1 dBFS nếu muốn; không phải LUFS, không phải mixing đa track. Nghe chương thô khác master. Kiểm tra cấu trúc/cache, nghe duyệt thực tế.
7. Xuất WAV PCM16 mono 24kHz, ZIP chương hoặc sách gồm WAV, SRT, VTT, transcript, audiobook.json. Phụ đề dựa thời lượng đoạn sau trim, không phải word-level forced alignment. Giới hạn 30 phút/chương, 512 MiB ZIP; xuất từng chương nếu lớn. Dùng tools/audiobook.py convert để tạo MP3 từng chương / M4B toàn sách với chapter metadata và tùy chọn loudnorm FFmpeg.
8. JSON backup riêng từng sách, không chứa khóa/audio; restore tạo sách mới. ZIP audiobook là bản xuất bản, không phải backup project. Dữ liệu không tự đồng bộ đa thiết bị.

## IndexTTS-2 tùy chọn
Cài upstream https://github.com/index-tts/index-tts và checkpoint theo hướng dẫn. Chép index-gateway.py vào upstream thành index_gateway.py; cài fastapi uvicorn; đặt các voice mẫu có quyền trong voices/an.wav. Chạy python -m uvicorn index_gateway:app --host 127.0.0.1 --port 8002. Đặt INDEX_MODEL_DIR, INDEX_VOICE_DIR, INDEX_API_KEY nếu cần. Gán Index voice ID an; endpoint http://127.0.0.1:8002/synthesize. Chỉ dùng giọng có quyền; không phơi server ra Internet. Tiếng Việt IndexTTS-2 chưa được benchmark, gateway chưa chạy checkpoint thật.

## Công cụ cục bộ
Python 3.10+; FFmpeg có trong PATH để convert. PDF text: pip install pypdf; python tools/audiobook.py extract novel.pdf novel.txt. Xuất MP3/M4B: python tools/audiobook.py convert book.zip output --format both --loudnorm. Không tự thực thi hay tải chương trình từ Internet.

## Kiểm thử và an toàn
node --input-type=module --check < studio.js; node test-core.mjs; node test-publishing.mjs. GitHub Actions kiểm tra JS, manifest, Python. API key lưu storage.local không mã hóa tại chỗ, không Chrome Sync, không telemetry, không gửi qua redirect, chỉ HTTPS/loopback. Nội dung gửi nhà cung cấp khi gọi API; có thể phát sinh phí. Không nhúng secret. Quyền host tùy chọn. Chưa có Chrome Web Store, pentest độc lập, xác nhận API thật, OCR PDF scan, BGM/mixing đa track, forced alignment, hay mô hình CVNSS4.0 native. Phiên bản 1.0.0 là mốc chức năng xuất bản, không phải chứng nhận 100% production.
Tham chiếu SonicVale / 音谷 https://github.com/xcLee001/SonicVale. Giữ nguyên dự án gốc; AGPL-3.0 theo ../LICENSE.
