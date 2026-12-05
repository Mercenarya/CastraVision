import ctypes
import os
import threading
import time
import tkinter as tk
from tkinter import filedialog, messagebox
import cv2
import easyocr
import numpy as np
import pyautogui
import pyperclip

# Chuẩn hóa DPI trên Windows để tránh lệch tọa độ chuột
try:
  ctypes.windll.user32.SetProcessDPIAware()
except Exception:
  pass

pyautogui.FAILSAFE = True


class AutoLocatorApp:

  def __init__(self, root):
    self.root = root
    self.root.title("Auto Di Chuột & Click Theo Ảnh / Chữ")
    self.root.geometry("480x420")
    self.root.resizable(False, False)

    self.image_path = ""
    self.reader = None

    self.setup_ui()

  def setup_ui(self):
    # --- PHẦN 1: CHỌN CHẾ ĐỘ ---
    tk.Label(
        self.root, text="1. CHỌN NGUỒN NHẬN DIỆN", font=("Arial", 10, "bold")
    ).pack(anchor="w", padx=15, pady=(12, 5))

    self.mode_var = tk.StringVar(value="image")

    frame_mode = tk.Frame(self.root)
    frame_mode.pack(fill="x", padx=20)
    tk.Radiobutton(
        frame_mode,
        text="Nạp ảnh mẫu (Tìm hình ảnh trên màn hình)",
        variable=self.mode_var,
        value="image",
        command=self.toggle_mode,
    ).pack(anchor="w")
    tk.Radiobutton(
        frame_mode,
        text="Nhập văn bản (Tìm chữ bằng OCR)",
        variable=self.mode_var,
        value="text",
        command=self.toggle_mode,
    ).pack(anchor="w")

    # --- KHUNG NẠP ẢNH ---
    self.frame_img = tk.LabelFrame(
        self.root, text="Nạp ảnh mẫu cần tìm", padx=10, pady=8
    )
    self.frame_img.pack(fill="x", padx=15, pady=8)

    self.lbl_file = tk.Label(
        self.frame_img, text="Chưa chọn file ảnh nào...", fg="gray", anchor="w"
    )
    self.lbl_file.pack(side="left", fill="x", expand=True)

    tk.Button(self.frame_img, text="Chọn Ảnh...", command=self.browse_image).pack(
        side="right"
    )

    # --- KHUNG NHẬP CHỮ ---
    self.frame_txt = tk.LabelFrame(
        self.root, text="Nhập chữ cần tìm", padx=10, pady=8
    )
    self.entry_text = tk.Entry(self.frame_txt, font=("Arial", 10))
    self.entry_text.pack(fill="x")

    # --- PHẦN 2: HÀNH ĐỘNG & THỜI GIAN ---
    tk.Label(
        self.root, text="2. CẤU HÌNH THAO TÁC", font=("Arial", 10, "bold")
    ).pack(anchor="w", padx=15, pady=(10, 5))

    frame_opt = tk.Frame(self.root)
    frame_opt.pack(fill="x", padx=20)

    tk.Label(frame_opt, text="Hành động:").grid(
        row=0, column=0, sticky="w", pady=4
    )
    self.action_var = tk.StringVar(value="move")
    tk.OptionMenu(
        frame_opt,
        self.action_var,
        "Chỉ di chuột tới (Move)",
        "Click chuột trái (Left Click)",
        "Nhấp đúp (Double Click)",
    ).grid(row=0, column=1, sticky="w", padx=10)
    self.action_var.set("Chỉ di chuột tới (Move)")

    tk.Label(frame_opt, text="Đếm ngược trước khi chạy (giây):").grid(
        row=1, column=0, sticky="w", pady=4
    )
    self.entry_delay = tk.Entry(frame_opt, width=8)
    self.entry_delay.insert(0, "3")
    self.entry_delay.grid(row=1, column=1, sticky="w", padx=10)

    tk.Label(frame_opt, text="Thời gian quét tối đa (giây):").grid(
        row=2, column=0, sticky="w", pady=4
    )
    self.entry_timeout = tk.Entry(frame_opt, width=8)
    self.entry_timeout.insert(0, "15")
    self.entry_timeout.grid(row=2, column=1, sticky="w", padx=10)

    # --- PHẦN 3: XÁC NHẬN & CHẠY ---
    self.btn_run = tk.Button(
        self.root,
        text="XÁC NHẬN & BẮT ĐẦU CHẠY",
        bg="#28a745",
        fg="white",
        font=("Arial", 10, "bold"),
        height=2,
        command=self.confirm_and_start,
    )
    self.btn_run.pack(fill="x", padx=15, pady=15)

    self.lbl_status = tk.Label(
        self.root, text="Trạng thái: Sẵn sàng", fg="blue", font=("Arial", 9)
    )
    self.lbl_status.pack(anchor="w", padx=15)

  def toggle_mode(self):
    if self.mode_var.get() == "image":
      self.frame_txt.pack_forget()
      self.frame_img.pack(
          fill="x", padx=15, pady=8, after=self.root.winfo_children()[1]
      )
    else:
      self.frame_img.pack_forget()
      self.frame_txt.pack(
          fill="x", padx=15, pady=8, after=self.root.winfo_children()[1]
      )

  def browse_image(self):
    file_path = filedialog.askopenfilename(
        title="Chọn ảnh mẫu",
        filetypes=[("Image Files", "*.png *.jpg *.jpeg *.bmp")],
    )
    if file_path:
      self.image_path = file_path
      self.lbl_file.config(text=os.path.basename(file_path), fg="black")

  def confirm_and_start(self):
    mode = self.mode_var.get()
    if mode == "image" and not self.image_path:
      messagebox.showwarning("Thiếu dữ liệu", "Vui lòng nạp file ảnh mẫu!")
      return
    if mode == "text" and not self.entry_text.get().strip():
      messagebox.showwarning("Thiếu dữ liệu", "Vui lòng nhập chữ cần tìm!")
      return

    try:
      delay = int(self.entry_delay.get())
      timeout = int(self.entry_timeout.get())
    except ValueError:
      messagebox.showerror("Lỗi", "Thời gian phải là số nguyên!")
      return

    target_desc = (
        f"Ảnh: {os.path.basename(self.image_path)}"
        if mode == "image"
        else f"Chữ: '{self.entry_text.get().strip()}'"
    )
    action_desc = self.action_var.get()

    # Hộp thoại xác nhận trước khi chạy
    confirm = messagebox.askyesno(
        "Xác nhận thực thi",
        f"Mục tiêu: {target_desc}\nHành động: {action_desc}\nChờ {delay}s rồi"
        f" quét tối đa {timeout}s.\n\nBạn có chắc chắn muốn chạy?",
    )
    if confirm:
      self.btn_run.config(state="disabled")
      threading.Thread(
          target=self.run_task, args=(mode, delay, timeout), daemon=True
      ).start()

  def perform_mouse_action(self, x, y):
    pyautogui.moveTo(x, y, duration=0.3)
    action = self.action_var.get()
    if "Left Click" in action:
      pyautogui.click()
    elif "Double Click" in action:
      pyautogui.doubleClick()

  def run_task(self, mode, delay, timeout):
    # Đếm ngược
    for i in range(delay, 0, -1):
      self.lbl_status.config(
          text=f"Trạng thái: Chuyển sang cửa sổ cần thao tác... ({i}s)",
          fg="orange",
      )
      time.sleep(1)

    start_time = time.time()

    if mode == "image":
      self.lbl_status.config(
          text="Trạng thái: Đang tìm ảnh trên màn hình...", fg="blue"
      )
      # Đọc ảnh hỗ trợ đường dẫn tiếng Việt bằng numpy + imdecode
      template = cv2.imdecode(
          np.fromfile(self.image_path, dtype=np.uint8), cv2.IMREAD_COLOR
      )
      h, w = template.shape[:2]

      while time.time() - start_time < timeout:
        screenshot = pyautogui.screenshot()
        screen_bgr = cv2.cvtColor(np.array(screenshot), cv2.COLOR_RGB2BGR)

        # So khớp mẫu ảnh (Template Matching)
        res = cv2.matchTemplate(screen_bgr, template, cv2.TM_CCOEFF_NORMED)
        _, max_val, _, max_loc = cv2.minMaxLoc(res)

        if max_val >= 0.8:  # Độ khớp >= 80%
          center_x = max_loc[0] + w // 2
          center_y = max_loc[1] + h // 2
          self.perform_mouse_action(center_x, center_y)
          self.finish_task(
              f"Thành công! Đã tìm thấy ảnh ({max_val*100:.1f}%) tại"
              f" ({center_x}, {center_y})",
              "green",
          )
          return
        time.sleep(0.3)

    else:
      self.lbl_status.config(
          text="Trạng thái: Đang tải model OCR & quét chữ...", fg="blue"
      )
      if self.reader is None:
        self.reader = easyocr.Reader(["vi", "en"], gpu=False, verbose=False)

      target_lower = self.entry_text.get().strip().lower()
      while time.time() - start_time < timeout:
        screenshot = pyautogui.screenshot()
        img = cv2.cvtColor(np.array(screenshot), cv2.COLOR_RGB2BGR)
        results = self.reader.readtext(img)

        for bbox, text, prob in results:
          if prob >= 0.5 and target_lower in text.lower():
            (top_left, _, bottom_right, _) = bbox
            center_x = int((top_left[0] + bottom_right[0]) / 2)
            center_y = int((top_left[1] + bottom_right[1]) / 2)
            self.perform_mouse_action(center_x, center_y)
            self.finish_task(
                f"Thành công! Tìm thấy '{text}' tại ({center_x}, {center_y})",
                "green",
            )
            return
        time.sleep(0.5)

    self.finish_task(
        f"Hết thời gian ({timeout}s): Không tìm thấy mục tiêu.", "red"
    )

  def finish_task(self, msg, color):
    self.lbl_status.config(text=f"Trạng thái: {msg}", fg=color)
    self.btn_run.config(state="normal")


if __name__ == "__main__":
  root = tk.Tk()
  app = AutoLocatorApp(root)
  root.mainloop()
