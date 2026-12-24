import { describe, expect, test } from "vitest";
import { demoteH1, excerpt, htmlToText } from "@/lib/plain-text";

describe("htmlToText", () => {
  test("giải mã ký tự và tách các khối", () => {
    expect(htmlToText("<p>A&amp;B</p><p>C</p>")).toBe("A&B C");
  });

  test("giải mã ký tự dạng tên, thập phân và thập lục", () => {
    expect(htmlToText("&quot;S&#7893;&quot;&nbsp;&#x110;&hellip; &eacute;")).toBe(
      '"Sổ" Đ… é',
    );
  });

  test("br, danh sách và tiêu đề tách chữ, thẻ trong dòng thì không", () => {
    expect(
      htmlToText(
        "<h2>Một</h2>Hai<br>Ba<br />Bốn<ul><li>Năm</li><li>Sáu</li></ul><strong>Bả</strong>y",
      ),
    ).toBe("Một Hai Ba Bốn Năm Sáu Bảy");
  });

  test("bỏ script, style, chú thích cùng nội dung", () => {
    expect(
      htmlToText(
        "A<script>alert(1)</script><STYLE type='text/css'>p{}</STYLE><!-- x --> B<script>còn lại",
      ),
    ).toBe("A B");
  });

  test("dấu > trong thuộc tính không lọt ra chữ", () => {
    expect(htmlToText('<a title="a > b" href="/x">Xem</a>')).toBe("Xem");
  });

  test("không ném lỗi với HTML hỏng", () => {
    expect(htmlToText("")).toBe("");
    expect(htmlToText("1 < 2 &amp; 3 > 2")).toBe("1 < 2 & 3 > 2");
    expect(htmlToText("&#99999999; &#xD800; &khong; &constructor;")).toBe(
      "&#99999999; &#xD800; &khong; &constructor;",
    );
    expect(htmlToText("&lt;b&gt;")).toBe("<b>");
  });
});

describe("excerpt", () => {
  test("chữ ngắn giữ nguyên", () => {
    expect(excerpt("Sổ lò xo", 8)).toBe("Sổ lò xo");
  });

  test("cắt ở ranh giới từ và thêm dấu ba chấm", () => {
    expect(excerpt("Sổ lò xo, kẻ ngang", 12)).toBe("Sổ lò xo…");
    expect(excerpt("Sổ lò xo kẻ ngang", 9)).toBe("Sổ lò xo…");
    expect(excerpt("Sổ lò xo kẻ ngang", 8)).toBe("Sổ lò…");
  });

  test("một từ quá dài vẫn bị cắt", () => {
    expect(excerpt("abcdefghij", 5)).toBe("abcd…");
  });

  test("mặc định không quá 155 ký tự", () => {
    const result = excerpt("chữ ".repeat(100));
    expect(result.length).toBeLessThanOrEqual(155);
    expect(result.endsWith("chữ…")).toBe(true);
  });
});

describe("demoteH1", () => {
  test.each([
    ["<h1>A</h1>", "<h2>A</h2>"],
    ['<h1 class="a" id="b">A</h1>', '<h2 class="a" id="b">A</h2>'],
    ['<H1\nstyle="x">A</H1 >', '<h2\nstyle="x">A</h2 >'],
  ])("%j", (input, output) => expect(demoteH1(input)).toBe(output));

  test("không đổi thẻ khác", () => {
    const html = "<h10>A</h10><header>B</header><h2>C</h2><h1x>D</h1x> h1";
    expect(demoteH1(html)).toBe(html);
  });
});
