from pathlib import Path


def clean_text(text):
    text = text.replace("ي", "ی").replace("ك", "ک")

    lines = text.splitlines()
    cleaned_lines = []

    for line in lines:
        cleaned_line = " ".join(line.split())

        if cleaned_line:
            cleaned_lines.append(cleaned_line)

    return "\n".join(cleaned_lines)


def main():
    input_path = Path("uploads/extracted_text.txt")
    output_path = Path("uploads/cleaned_text.txt")

    text = input_path.read_text(encoding="utf-8")
    cleaned_text = clean_text(text)

    output_path.write_text(cleaned_text, encoding="utf-8")

    print("پاک‌سازی متن PDF انجام شد.")
    print(f"فایل خروجی: {output_path}")
    print(f"تعداد کاراکترهای متن اولیه: {len(text)}")
    print(f"تعداد کاراکترهای متن پاک‌سازی‌شده: {len(cleaned_text)}")


if __name__ == "__main__":
    main()