from pypdf import PdfReader
from pathlib import Path

pdf_path = Path("uploads/7fcf1ba808744d09a3dcb8f23a45d160.pdf")
output_path = Path("uploads/extracted_text.txt")

reader = PdfReader(pdf_path)

with output_path.open("w", encoding="utf-8") as output_file:
    for page_number, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""

        output_file.write(f"\n--- صفحه {page_number} ---\n")
        output_file.write(text)
        output_file.write("\n")

print(f"تعداد صفحات PDF: {len(reader.pages)}")
print(f"متن استخراج‌شده ذخیره شد: {output_path}")