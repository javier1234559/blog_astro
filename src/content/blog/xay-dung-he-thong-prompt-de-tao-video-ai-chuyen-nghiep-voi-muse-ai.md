---
external: false
draft: false
title: "Xây dựng hệ thống Prompt để tạo video AI chuyên nghiệp với Muse AI"
date: "2026-12-09"
author: "Javier"
slug: "xay-dung-he-thong-prompt-de-tao-video-ai-chuyen-nghiep-voi-muse-ai"
status: "Published"
categories:
  - name: "prompt"
    color: "purple"
  - name: "ai"
    color: "red"
  - name: "it"
    color: "blue"
readingTime: "9 min read"
---
---


## 1. Giới thiệu


Các công cụ AI tạo video đang giúp việc sản xuất nội dung trở nên dễ tiếp cận hơn. Tuy nhiên, có một vấn đề mà nhiều người gặp phải: **Kết quả video thường không giống với những gì họ tưởng tượng.**


Một prompt đơn giản như:

> A cinematic shot of a man walking in the rain.

Có thể tạo ra một video đẹp, nhưng chưa chắc đáp ứng được yêu cầu về góc máy, chuyển động, ánh sáng, cảm xúc hay tính nhất quán giữa các cảnh.


Đây là lý do chúng ta cần một hệ thống prompt có cấu trúc.


Thay vì viết những câu lệnh ngẫu nhiên, hãy chia yêu cầu thành những thành phần cụ thể để AI hiểu rõ hơn về cảnh quay mà bạn muốn tạo.


Bài viết này giới thiệu cách tiếp cận xây dựng prompt và quy trình sản xuất video với Muse AI.


## 2. Tư duy xây dựng Prompt cho video AI


Một video không đơn thuần là tập hợp những hình ảnh đẹp.


Nó được tạo thành từ nhiều yếu tố:

- Chủ thể (Subject): Ai hoặc vật gì xuất hiện?
- Bối cảnh (Environment): Cảnh diễn ra ở đâu?
- Hành động (Action): Chủ thể đang làm gì?
- Góc máy (Camera): Người xem nhìn cảnh từ đâu?
- Ánh sáng (Lighting): Không gian được chiếu sáng như thế nào?
- Phong cách (Visual Style): Video có phong cách hình ảnh gì?
- Chuyển động và thời lượng (Motion & Duration): Cảnh diễn ra và kết thúc như thế nào?

Đây là một framework 7 thành tố có thể sử dụng để tổ chức prompt video.


### 2.1. Subject – Chủ thể


Xác định đối tượng chính trong cảnh quay.


Ví dụ:

- A young woman wearing a white dress.
- An old man sitting beside a window.
- A futuristic sports car.

Không nên chỉ mô tả chủ thể bằng một danh từ chung chung. Hãy bổ sung các đặc điểm nhận diện cần thiết để kết quả rõ ràng hơn.


### 2.2. Environment – Bối cảnh


Xác định không gian và môi trường xung quanh.


Ví dụ:

- In a quiet Japanese street.
- Inside a futuristic laboratory.
- On a mountain surrounded by thick fog.

Bối cảnh giúp AI hiểu không gian mà chủ thể đang tồn tại.


### 2.3. Action – Hành động


Mô tả chính xác điều đang xảy ra.


Ví dụ:

- Slowly walking toward the camera.
- Looking through the window.
- Turning around and smiling.

Đối với video, hành động đặc biệt quan trọng vì nó quyết định những gì xảy ra theo thời gian.


### 2.4. Camera – Góc máy


Camera quyết định cách người xem cảm nhận cảnh quay.


Một số thuật ngữ phổ biến:


| Camera technique | Ý nghĩa                         |
| ---------------- | ------------------------------- |
| Wide shot        | Toàn cảnh                       |
| Medium shot      | Trung cảnh                      |
| Close-up         | Cận cảnh                        |
| Extreme close-up | Siêu cận                        |
| Low angle        | Góc máy thấp                    |
| High angle       | Góc máy cao                     |
| Tracking shot    | Máy quay di chuyển theo chủ thể |
| Dolly zoom       | Hiệu ứng thay đổi phối cảnh     |


### 2.5. Lighting – Ánh sáng


Ánh sáng góp phần tạo cảm xúc và chiều sâu cho video.


Ví dụ:

- Soft natural lighting.
- Golden hour lighting.
- Dramatic cinematic lighting.
- Neon lighting.
- Volumetric lighting.

### 2.6. Visual Style – Phong cách hình ảnh


Định nghĩa phong cách tổng thể của video.


Ví dụ:

- Cinematic realism.
- Documentary style.
- Vintage film aesthetic.
- Cyberpunk.
- Minimalist commercial.
- Anime-inspired visual style.

### 2.7. Motion & Duration – Chuyển động và thời lượng


Mô tả cách cảnh quay vận động và khoảng thời gian mong muốn.


Ví dụ:

- Slow cinematic camera movement.
- Smooth tracking movement.
- Subtle handheld motion.
- A continuous 5-second shot.

Đặc biệt, cần phân biệt chuyển động của camera và chuyển động của chủ thể. Đây là hai yếu tố khác nhau và nên được mô tả rõ ràng.


## 3. Xây dựng Prompt theo cấu trúc


Khi đã hiểu các thành tố, bạn có thể kết hợp chúng thành một prompt hoàn chỉnh.


Cấu trúc tham khảo:


```plain text
[SUBJECT]

[ENVIRONMENT]

[ACTION]

[CAMERA ANGLE AND MOVEMENT]

[LIGHTING]

[VISUAL STYLE]

[DURATION AND MOTION]
```


Ví dụ:


```plain text
A young woman wearing a white dress,
standing alone on a quiet Japanese street
during a rainy evening.

She slowly walks toward the camera
while holding a transparent umbrella.

Medium shot, smooth tracking shot,
cinematic camera movement.

Soft neon reflections on wet pavement,
moody blue lighting.

Cinematic realism, shallow depth of field,
highly detailed visual composition.

A continuous 5-second cinematic shot.
```


Điểm quan trọng không nằm ở việc prompt càng dài càng tốt.


Mục tiêu là làm cho từng yêu cầu rõ ràng, nhất quán và không mâu thuẫn với nhau.


## 4. Lập kế hoạch video theo thời lượng


Một trong những sai lầm khi sử dụng AI tạo video là cố gắng tạo toàn bộ nội dung trong một lần.


Thay vào đó, hãy chia video thành những cảnh nhỏ (shots), mỗi cảnh đảm nhận một nhiệm vụ kể chuyện cụ thể.


### 4.1. Video 45 giây


Phù hợp với:

- Short-form content.
- Product introduction.
- Social media videos.
- Quick storytelling.

Cấu trúc tham khảo:


| Thời gian | Nội dung     | Mục tiêu               |
| --------- | ------------ | ---------------------- |
| 0–5s      | Hook         | Thu hút sự chú ý       |
| 5–15s     | Context      | Giới thiệu vấn đề      |
| 15–30s    | Main content | Truyền tải thông điệp  |
| 30–40s    | Payoff       | Điểm nhấn hoặc kết quả |
| 40–45s    | CTA          | Kêu gọi hành động      |


### 4.2. Video 60 giây


Phù hợp với video giới thiệu sản phẩm, giải thích tính năng hoặc kể một câu chuyện ngắn.


| Thời gian | Nội dung                |
| --------- | ----------------------- |
| 0–5s      | Hook                    |
| 5–15s     | Problem / Context       |
| 15–30s    | Solution / Main story   |
| 30–45s    | Demonstration / Details |
| 45–55s    | Benefits / Payoff       |
| 55–60s    | CTA                     |


### 4.3. Video 90 giây


Phù hợp với:

- Product showcase.
- Brand storytelling.
- Explainer videos.
- Short documentaries.

| Thời gian | Nội dung                 |
| --------- | ------------------------ |
| 0–5s      | Hook                     |
| 5–20s     | Introduction             |
| 20–40s    | Problem / Context        |
| 40–60s    | Main story / Solution    |
| 60–75s    | Demonstration / Evidence |
| 75–85s    | Conclusion               |
| 85–90s    | CTA                      |


Lưu ý: Đây là các cấu trúc tham khảo, không phải quy tắc cố định. Hãy điều chỉnh thời lượng theo nội dung và nền tảng phát hành.


## 5. Quy trình sản xuất video bằng AI


Một workflow thực tế có thể chia thành các giai đoạn sau:


### Step 1: Define the concept


Trước khi viết prompt, hãy xác định:

- Video muốn truyền tải điều gì?
- Đối tượng người xem là ai?
- Phong cách hình ảnh mong muốn?
- Thời lượng video?
- Nền tảng phát hành?

### Step 2: Write the script


Xây dựng kịch bản trước khi tạo video.


Kịch bản nên bao gồm:

- Hook.
- Voice-over.
- Scene description.
- Visual direction.
- Camera direction.
- Duration.
- Transition.

### Step 3: Create the shot list


Chia kịch bản thành các cảnh quay riêng biệt.


Ví dụ:


| Scene | Duration | Visual                  | Camera        |
| ----- | -------- | ----------------------- | ------------- |
| 01    | 5s       | Thành phố về đêm        | Wide shot     |
| 02    | 5s       | Nhân vật bước đi        | Tracking shot |
| 03    | 4s       | Gương mặt nhân vật      | Close-up      |
| 04    | 6s       | Nhân vật nhìn ra cửa sổ | Medium shot   |


### Step 4: Generate prompts


Viết prompt riêng cho từng cảnh.


Không nên sử dụng một prompt chung cho toàn bộ video nếu các cảnh có hành động, bối cảnh hoặc góc máy khác nhau.


### Step 5: Generate and review


Sau khi tạo video:

- Kiểm tra chủ thể có đúng không.
- Kiểm tra hành động có tự nhiên không.
- Kiểm tra camera movement.
- Kiểm tra tính nhất quán hình ảnh.
- Tạo lại những cảnh chưa đạt yêu cầu.

### Step 6: Post-production


Ghép các cảnh lại và hoàn thiện:

- Voice-over.
- Background music.
- Sound effects.
- Transitions.
- Subtitles.
- Color grading.

Một video AI tốt không chỉ phụ thuộc vào công cụ tạo video mà còn phụ thuộc vào quá trình biên tập và hậu kỳ.


## 6. Những nguyên tắc cần nhớ


**1. Một cảnh nên có một hành động chính.**


Đừng cố nhồi nhét quá nhiều hành động vào một cảnh ngắn.


**2. Phân biệt camera movement và subject movement.**


Camera di chuyển không đồng nghĩa với chủ thể di chuyển.


**3. Ưu tiên tính nhất quán.**


Nếu video có nhiều cảnh với cùng một nhân vật, cần duy trì các đặc điểm nhận diện xuyên suốt.


**4. Đừng lạm dụng những từ ngữ chung chung.**


Các từ như beautiful, amazing hay cinematic không thể thay thế mô tả cụ thể.


**5. Luôn review kết quả.**


Prompt engineering là quá trình thử nghiệm, đánh giá và cải thiện liên tục.


## 7. Kết luận


Sử dụng AI để tạo video không chỉ là học cách viết prompt.


Đó là quá trình kết hợp tư duy kể chuyện, ngôn ngữ điện ảnh, kỹ thuật quay phim và khả năng kiểm soát đầu ra của AI.


Thay vì hỏi:


"Làm thế nào để viết một prompt thật hay?"


Hãy bắt đầu bằng câu hỏi:


"Mình muốn khán giả nhìn thấy điều gì, cảm nhận điều gì và trải nghiệm điều gì trong từng cảnh quay?"


Khi tư duy được theo cách đó, prompt không còn là một câu lệnh ngẫu nhiên mà trở thành một bản chỉ dẫn sản xuất video có cấu trúc.


---


## References

- [Hệ thống Prompt Muse AI – Kho câu lệnh tạo video](https://promptcreditvideo-muse-dhc.netlify.app/)