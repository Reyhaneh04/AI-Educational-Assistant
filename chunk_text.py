def split_text_into_chunks(text, chunk_size=80):
    sentences = text.split(". ")

    chunks = []
    current_chunk = ""

    for sentence in sentences:
        sentence = sentence.strip()

        if not sentence:
            continue

        if len(current_chunk) + len(sentence) + 1 <= chunk_size:
            if current_chunk:
                current_chunk += " "

            current_chunk += sentence

        else:
            if current_chunk:
                chunks.append(current_chunk)

            current_chunk = sentence

    if current_chunk:
        chunks.append(current_chunk)

    return chunks


def main():
    text = (
        "هوش مصنوعی یک حوزه از علوم کامپیوتر است. "
        "یادگیری ماشین یکی از شاخه‌های هوش مصنوعی است. "
        "یادگیری عمیق از شبکه‌های عصبی استفاده می‌کند."
    )

    chunks = split_text_into_chunks(text)

    for index, chunk in enumerate(chunks, start=1):
        print(f"قطعه {index}: {chunk}")
        print(f"تعداد کاراکتر: {len(chunk)}")
        print("---")


if __name__ == "__main__":
    main()