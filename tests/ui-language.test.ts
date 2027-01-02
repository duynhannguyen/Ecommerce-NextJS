import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, test } from "vitest";
import { discountCodeSchema } from "@/types/discount-code-schema";
import { LoginSchema } from "@/types/login-schema";
import { newPasswordSchema } from "@/types/new-password-schema";
import { RegisterSchema } from "@/types/register-schema";
import { ResetSchema } from "@/types/reset-schema";
import { SettingSchema } from "@/types/settings-shema";
import { StockInputSchema } from "@/types/variant-schema";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FOLDERS = ["app", "components", "lib", "server", "types"];

/** English that must not come back, even inside a Vietnamese sentence. */
const BANNED = [
  "Login",
  "Sign in",
  "Sign out",
  "Add to cart",
  "Your cart",
  "Check out",
  "Something went wrong",
  "Please",
  "must be",
  "successfully",
  "Product Title",
  "Coupon",
];

/** Text without a Vietnamese mark that is still correct. */
const ALLOWED = new Set([
  "Email",
  "Email:",
  // Loan words that Vietnamese shops use, and a color name without marks.
  "Banner",
  "Flash sale",
  "flash sale",
  "trong",
  "Link",
  "Xanh",
  "a@gmail.com",
  "GitHub",
  "Tag",
  "MB",
  "sao",
  "Giao trang",
  "Xem",
  "Trang",
  "Trang sau",
  "Doanh thu:",
  // Field names and error types of react-hook-form.
  "variantImages",
  "validate",
  // The class list of the "link" button.
  "text-primary underline-offset-4 hover:underline",
  "Xanh da trời",
  // The study room of the town.
  "Xong",
  "Xoay",
  "Trong kho",
  "Mã",
  // Values that code reads, not people.
  "OUT_OF_STOCK",
  "NOT_ENOUGH_STOCK",
  "NOT_FOUND",
]);

const TEXT_ATTRIBUTES = new Set([
  "placeholder",
  "aria-label",
  "aria-roledescription",
  "title",
  "alt",
  "label",
  "cardTitle",
  "BackButtonLabel",
  "containerAriaLabel",
]);

const TEXT_PROPERTIES = new Set([
  "message",
  "error",
  "success",
  "twoFactor",
  "label",
  "title",
  "description",
  "text",
  "link",
  "button",
  "allowedContent",
  "placeholder",
  "required_error",
  "invalid_type_error",
]);

/** Calls that show their string arguments: toasts, form errors, Zod rules. */
const TEXT_CALLS =
  /^(toast(\.\w+)?|runWithToast|setError|setSuccess|problem|failed|ActionError|\w*\.(min|max|int|regex|refine|email))$/;

/** Constants that hold messages or labels. */
const TEXT_CONSTANTS = /LABEL|NAMES|MESSAGE|ERROR|UNKNOWN|FALLBACK|TAKEN|CHOOSE|BOTH/;

function sourceFiles(folder: string): string[] {
  return readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) {
        // SQL migrations hold no interface text.
        return entry.name === "migrations" ? [] : sourceFiles(path);
      }
      return /\.tsx?$/.test(entry.name) ? [path] : [];
    },
  );
}

/** The strings that an expression can show. Comparisons and keys are not text. */
function literals(node: ts.Node): string[] {
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isTemplateExpression(node)) {
    return [
      node.head.text,
      ...node.templateSpans.flatMap((span) => [
        ...literals(span.expression),
        span.literal.text,
      ]),
    ];
  }
  if (ts.isConditionalExpression(node)) {
    return [...literals(node.whenTrue), ...literals(node.whenFalse)];
  }
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind;
    if (
      operator === ts.SyntaxKind.AmpersandAmpersandToken ||
      operator === ts.SyntaxKind.BarBarToken ||
      operator === ts.SyntaxKind.QuestionQuestionToken ||
      operator === ts.SyntaxKind.PlusToken
    ) {
      return [...literals(node.left), ...literals(node.right)];
    }
    return [];
  }
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) {
    return literals(node.expression);
  }
  if (ts.isArrowFunction(node) && !ts.isBlock(node.body)) {
    return literals(node.body);
  }
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.flatMap((property) =>
      // The path of a Zod issue names a field.
      ts.isPropertyAssignment(property) && property.name.getText() !== "path"
        ? literals(property.initializer)
        : [],
    );
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.flatMap(literals);
  }
  if (ts.isNewExpression(node) && node.expression.getText() === "Map") {
    return (node.arguments ?? []).flatMap((argument) =>
      ts.isArrayLiteralExpression(argument)
        ? argument.elements.flatMap((pair) =>
            ts.isArrayLiteralExpression(pair)
              ? pair.elements.slice(1).flatMap(literals)
              : [],
          )
        : [],
    );
  }
  return [];
}

function textsOf(path: string): string[] {
  const source = ts.createSourceFile(
    path,
    readFileSync(join(ROOT, path), "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      found.push(node.text);
    } else if (ts.isJsxExpression(node) && node.expression) {
      const inAttribute = ts.isJsxAttribute(node.parent);
      if (!inAttribute) found.push(...literals(node.expression));
    } else if (ts.isJsxAttribute(node) && node.initializer) {
      if (TEXT_ATTRIBUTES.has(node.name.getText())) {
        const value = ts.isJsxExpression(node.initializer)
          ? node.initializer.expression
          : node.initializer;
        if (value) found.push(...literals(value));
      }
    } else if (
      ts.isPropertyAssignment(node) &&
      TEXT_PROPERTIES.has(node.name.getText())
    ) {
      found.push(...literals(node.initializer));
    } else if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const name = node.expression.getText().replace(/[\s\S]*\.(?=\w+\.\w+$)/, "");
      const method = ts.isPropertyAccessExpression(node.expression)
        ? `x.${node.expression.name.text}`
        : name;
      if (TEXT_CALLS.test(name) || TEXT_CALLS.test(method)) {
        found.push(...(node.arguments ?? []).flatMap(literals));
      }
    } else if (
      ts.isVariableDeclaration(node) &&
      TEXT_CONSTANTS.test(node.name.getText()) &&
      node.initializer
    ) {
      found.push(...literals(node.initializer));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found.map((text) => text.replace(/\s+/g, " ").trim());
}

/** A letter that only Vietnamese text has here: with a mark, or đ. */
const VIETNAMESE =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

const isVietnamese = (text: string) => VIETNAMESE.test(text.normalize("NFC"));

const isEnglish = (text: string) => {
  const lower = text.toLowerCase();
  if (BANNED.some((word) => lower.includes(word.toLowerCase()))) return true;
  // A piece of a URL is not a sentence.
  if (ALLOWED.has(text) || text.startsWith("/")) return false;
  return /[A-Za-z]{2}/.test(text) && !isVietnamese(text);
};

test("nhận ra chữ tiếng Anh, kể cả khi có ký tự ngoài ASCII", () => {
  const english = [
    "Uploading…",
    "Create an account 🎉",
    "Add a new coupon for your product 🎫",
    "SIGN IN",
  ];
  const vietnamese = [
    "Đang tải…",
    "Tạo tài khoản 🎉",
    "đơn",
    // Marks as separate characters.
    "Xóa mã".normalize("NFD"),
    "Email",
  ];
  expect(english.filter((text) => !isEnglish(text))).toEqual([]);
  expect(vietnamese.filter(isEnglish)).toEqual([]);
});

test("chữ trên giao diện là tiếng Việt", () => {
  const english = FOLDERS.flatMap(sourceFiles).flatMap((path) =>
    textsOf(path)
      .filter(isEnglish)
      .map((text) => `${path}: ${text}`),
  );
  expect(english).toEqual([]);
});

const coupon = {
  couponCode: "GIAM10",
  discountAmount: 10,
  allProduct: true,
  products: [],
};

// A rule without its own message gets an English one from Zod.
test.each([
  ["đăng nhập", LoginSchema, { email: "a", password: "" }],
  ["đăng ký", RegisterSchema, { email: "a", password: "1", name: "a" }],
  ["quên mật khẩu", ResetSchema, { email: "a" }],
  ["mật khẩu mới", newPasswordSchema, { password: "1" }],
  ["cài đặt", SettingSchema, { password: "1", newPassword: "1" }],
  ["tồn kho là chữ", StockInputSchema, "abc"],
  ["tồn kho lẻ", StockInputSchema, 1.5],
  [
    "mã: chữ thay cho số",
    discountCodeSchema,
    { ...coupon, discountAmount: "x", limit: "x", expiresAt: "x" },
  ],
  [
    "mã: số lẻ, ngày đã qua",
    discountCodeSchema,
    { ...coupon, discountAmount: 1.5, limit: 1.5, expiresAt: "2000-01-01" },
  ],
])("lỗi nhập liệu (%s) là tiếng Việt", (_name, schema, input) => {
  const result = schema.safeParse(input);
  expect(result.success).toBe(false);
  const messages = result.error!.issues.map((issue) => issue.message);
  expect(messages.filter((message) => !isVietnamese(message))).toEqual([]);
});

test("ô ngày hết hạn và số lượt dùng đã xóa trắng nghĩa là không giới hạn", () => {
  const result = discountCodeSchema.safeParse({
    ...coupon,
    expiresAt: "",
    limit: "",
  });
  expect(result.success).toBe(true);
  expect(result.data?.expiresAt).toBeUndefined();
  expect(result.data?.limit).toBeUndefined();
});
