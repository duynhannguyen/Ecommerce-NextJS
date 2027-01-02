import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import { BANNER_COLORS, BANNER_KINDS } from "../lib/banner";
import { CATEGORY_COLORS } from "../lib/category-colors";
import { MILESTONES } from "../lib/town/rewards";
export const RoleEnum = pgEnum("roles", ["user", "admin"]);
export const DiscountType = pgEnum("discountType", ["Percented", "Fixed"]);
export const posts = pgTable("post", {
  id: serial("id").primaryKey().notNull(),
  title: text("title").notNull(),
});
export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
    .notNull(),
  name: text("name"),
  email: text("email").notNull(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  password: text("password"),
  image: text("image"),
  twoFactorEnabled: boolean("twoFactorEnabled").default(false),
  role: RoleEnum("roles").default("user"),
  customerId: text("customerId"),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => ({
    compoundKey: primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  })
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const authenticators = pgTable(
  "authenticator",
  {
    credentialID: text("credentialID").notNull().unique(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    providerAccountId: text("providerAccountId").notNull(),
    credentialPublicKey: text("credentialPublicKey").notNull(),
    counter: integer("counter").notNull(),
    credentialDeviceType: text("credentialDeviceType").notNull(),
    credentialBackedUp: boolean("credentialBackedUp").notNull(),
    transports: text("transports"),
  },
  (authenticator) => ({
    compositePK: primaryKey({
      columns: [authenticator.userId, authenticator.credentialID],
    }),
  })
);

export const emailTokens = pgTable(
  "email_tokens",
  {
    id: text("identifier")
      .notNull()
      .$defaultFn(() => crypto.randomUUID()),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
    email: text("email").notNull(),
  },
  (vt) => ({
    compositePk: primaryKey({
      columns: [vt.id, vt.token],
    }),
  })
);
export const passwordResetToken = pgTable(
  "passwordResetToken",
  {
    id: text("id")
      .$defaultFn(() => crypto.randomUUID())
      .notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
    email: text("email").notNull(),
  },
  (passwordReset) => ({
    compositePk: primaryKey({
      columns: [passwordReset.id, passwordReset.token],
    }),
  })
);
export const twoFactorTokens = pgTable(
  "twoFactorTokens",
  {
    id: text("id")
      .$defaultFn(() => crypto.randomUUID())
      .notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
    email: text("email").notNull(),
    userID: text("UserID").references(() => users.id, { onDelete: "cascade" }),
  },
  (twoFactor) => ({
    compositePk: primaryKey({
      columns: [twoFactor.id, twoFactor.token],
    }),
  })
);

export { CATEGORY_COLORS };

export const category = pgTable("category", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  color: text("color", { enum: CATEGORY_COLORS }).notNull(),
  image: text("image"),
  order: integer("order").notNull().default(0),
});

export const Product = pgTable("product", {
  id: serial("id").primaryKey(),
  description: text("description").notNull(),
  title: text("title").notNull(),
  created: timestamp("created").defaultNow(),
  price: real("price").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  // null only for rows that the previous code wrote.
  slug: text("slug").unique(),
  categoryId: integer("categoryId").references(() => category.id, {
    onDelete: "restrict",
  }),
  author: text("author"),
  publisher: text("publisher"),
  brand: text("brand"),
  gtin: text("gtin"),
  updated: timestamp("updated", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const productVariants = pgTable(
  "productVariants",
  {
    id: serial("id").primaryKey(),
    color: text("color").notNull(),
    productType: text("productType").notNull(),
    // Short name for customers. Empty: show productType.
    label: text("label"),
    updated: timestamp("updated").defaultNow(),
    productId: serial("productId")
      .notNull()
      .references(() => Product.id, { onDelete: "cascade" }),
    hidden: boolean("hidden").notNull().default(false),
    // null: stock is not tracked and the variant can still be sold.
    stock: integer("stock"),
  },
  (table) => ({
    stockNotNegative: check(
      "stock_not_negative",
      sql`${table.stock} IS NULL OR ${table.stock} >= 0`
    ),
  })
);

export const variantsImages = pgTable("variantsImages", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  size: real("size").notNull(),
  name: text("name").notNull(),
  order: real("order").notNull(),
  variantId: serial("variantId")
    .notNull()
    .references(() => productVariants.id, {
      onDelete: "cascade",
    }),
});

export const variantsTags = pgTable("variantsTags", {
  id: serial("id").primaryKey(),
  tag: text("tag").notNull(),
  variantId: serial("variantId")
    .notNull()
    .references(() => productVariants.id, {
      onDelete: "cascade",
    }),
});

export const categoryRelations = relations(category, ({ many }) => ({
  products: many(Product, { relationName: "category" }),
}));

export const productRelations = relations(Product, ({ one, many }) => ({
  category: one(category, {
    fields: [Product.categoryId],
    references: [category.id],
    relationName: "category",
  }),
  productVariants: many(productVariants, { relationName: "productVariants" }),
  reviews: many(reviews, { relationName: "reviews" }),
  productOnCode: many(discountCodeProduct, { relationName: "productOnCode" }),
}));
export const productVariantsRelation = relations(
  productVariants,
  ({ one, many }) => ({
    product: one(Product, {
      fields: [productVariants.productId],
      references: [Product.id],
      relationName: "productVariants",
    }),
    variantsImages: many(variantsImages, { relationName: "variantsImages" }),
    variantsTags: many(variantsTags, { relationName: "variantsTags" }),
  })
);

export const variantTagsRelations = relations(variantsTags, ({ one }) => ({
  productVariant: one(productVariants, {
    fields: [variantsTags.variantId],
    references: [productVariants.id],
    relationName: "variantsTags",
  }),
}));
export const variantsImagesRelations = relations(variantsImages, ({ one }) => ({
  productVariants: one(productVariants, {
    fields: [variantsImages.variantId],
    references: [productVariants.id],
    relationName: "variantsImages",
  }),
}));

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    rating: real("rating").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: serial("productId")
      .notNull()
      .references(() => Product.id, { onDelete: "cascade" }),
    comments: text("comments").notNull(),
    created: timestamp("created").defaultNow(),
  },
  (table) => {
    return {
      productIdx: index("productIdx").on(table.productId),
      userIdx: index("userIdx").on(table.userId),
    };
  }
);

export const reviewsRelations = relations(reviews, ({ one }) => ({
  product: one(Product, {
    fields: [reviews.productId],
    references: [Product.id],
    relationName: "reviews",
  }),
  user: one(users, {
    fields: [reviews.userId],
    references: [users.id],
    relationName: "user_reviews",
  }),
}));

export const userRelations = relations(users, ({ many }) => ({
  reviews: many(reviews, {
    relationName: "user_reviews",
  }),
  orders: many(orders, { relationName: "user_orders" }),
}));

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    total: real("total").notNull(),
    status: text("status").notNull(),
    created: timestamp("created").defaultNow(),
    receiptURL: text("receiptURL"),
    paymentIntentId: text("paymentIntentId"),
    // Integer VND. Old orders have none: show amount ?? Math.round(total).
    amount: integer("amount"),
    discountAmount: integer("discountAmount").notNull().default(0),
    expiresAt: timestamp("expiresAt", { withTimezone: true }),
    fingerprint: text("fingerprint"),
    recipientName: text("recipientName"),
    phone: text("phone"),
    address: text("address"),
    couponHeld: boolean("couponHeld").notNull().default(false),
    updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    oneWaiting: uniqueIndex("orders_one_waiting")
      .on(table.userId)
      .where(sql`status = 'awaiting_payment'`),
  })
);

export const ordersRelation = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
    relationName: "user_orders",
  }),
  orderProduct: many(orderProduct, { relationName: "orderProduct" }),
  orderOnCode: many(discountCodeOrder, { relationName: "orderOnCode" }),
}));

export const orderProduct = pgTable("orderProduct", {
  id: serial("id").primaryKey(),
  quantity: integer("quantity").notNull(),
  productVariantId: serial("productVariantId")
    .notNull()
    .references(() => productVariants.id, { onDelete: "restrict" }),
  productId: serial("productId")
    .notNull()
    .references(() => Product.id, { onDelete: "restrict" }),
  orderId: serial("orderId")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  // Snapshot of what was bought. Old rows have none.
  unitPrice: integer("unitPrice"),
  title: text("title"),
  variantName: text("variantName"),
  image: text("image"),
  reservedQuantity: integer("reservedQuantity").notNull().default(0),
  // Set when the line was sold at a flash sale price. Old rows have none.
  flashSaleItemId: integer("flashSaleItemId").references(
    () => flashSaleItem.id,
    { onDelete: "set null" }
  ),
  // The list price at the time of the order. Old rows have none.
  listPrice: integer("listPrice"),
  // The flash sale slots that this line holds. Returned with the stock.
  flashReserved: integer("flashReserved").notNull().default(0),
});

export const orderProductRelations = relations(orderProduct, ({ one }) => ({
  orders: one(orders, {
    fields: [orderProduct.orderId],
    references: [orders.id],
    relationName: "orderProduct",
  }),
  product: one(Product, {
    fields: [orderProduct.productId],
    references: [Product.id],
    relationName: "products",
  }),
  productVariants: one(productVariants, {
    fields: [orderProduct.productVariantId],
    references: [productVariants.id],
    relationName: "productVariants",
  }),
}));

export const discountCode = pgTable("discountCode", {
  id: text("id")
    .notNull()
    .$defaultFn(() => crypto.randomUUID())
    .primaryKey(),
  discountAmount: integer("discountAmount").notNull(),
  discountType: DiscountType("discountType").notNull(),
  code: text("code").notNull().unique(),
  limit: integer("limit"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  expiresAt: timestamp("expires"),
  uses: integer("uses").default(0),
  isActive: boolean("isActive").default(true).notNull(),
  allProducts: boolean("allProducts").default(false).notNull(),
  /**
   * Only this customer can use the code. It goes with the customer: "set null"
   * would give the code to everyone.
   */
  ownerId: text("ownerId").references(() => users.id, { onDelete: "cascade" }),
  /** The price of the cart before the discount must be at least this. */
  minOrder: integer("minOrder"),
});

export const discountCodeRlations = relations(discountCode, ({ many }) => ({
  codeOnProduct: many(discountCodeProduct, { relationName: "codeOnProduct" }),
  codeOnOrder: many(discountCodeOrder, { relationName: "codeOnOrder" }),
}));

export const discountCodeProduct = pgTable(
  "discountCodeProduct",
  {
    productId: serial("productId")
      .notNull()
      .references(() => Product.id, { onDelete: "cascade" }),
    discountCodeId: text("discountCodeId")
      .notNull()
      .references(() => discountCode.id, { onDelete: "cascade" }),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.productId, table.discountCodeId],
    }),
  })
);
export const discountCodeProductRelation = relations(
  discountCodeProduct,
  ({ one }) => ({
    codeOnProduct: one(discountCode, {
      fields: [discountCodeProduct.discountCodeId],
      references: [discountCode.id],
      relationName: "codeOnProduct",
    }),
    productOnCode: one(Product, {
      fields: [discountCodeProduct.productId],
      references: [Product.id],
      relationName: "productOnCode",
    }),
  })
);
export const discountCodeOrder = pgTable(
  "discountCodeOrder",
  {
    orderId: serial("orderId")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    discountCodeId: text("discountCodeId")
      .notNull()
      .references(() => discountCode.id, { onDelete: "restrict" }),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.orderId, table.discountCodeId],
    }),
  })
);
export const discountCodeOrderRelation = relations(
  discountCodeOrder,
  ({ one }) => ({
    codeOnOrder: one(discountCode, {
      fields: [discountCodeOrder.discountCodeId],
      references: [discountCode.id],
      relationName: "codeOnOrder",
    }),
    productOnCode: one(orders, {
      fields: [discountCodeOrder.orderId],
      references: [orders.id],
      relationName: "orderOnCode",
    }),
  })
);

export const banner = pgTable(
  "banner",
  {
    id: serial("id").primaryKey(),
    kind: text("kind", { enum: BANNER_KINDS }).notNull(),
    title: text("title"),
    buttonLabel: text("buttonLabel"),
    href: text("href").notNull(),
    imageUrl: text("imageUrl").notNull(),
    mobileImageUrl: text("mobileImageUrl"),
    alt: text("alt"),
    color: text("color", { enum: BANNER_COLORS }).notNull().default("blue"),
    startsAt: timestamp("startsAt", { withTimezone: true }),
    endsAt: timestamp("endsAt", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    order: integer("order").notNull().default(0),
    createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    orderIdx: index("banner_order_idx").on(table.order, table.id),
    kindCheck: check(
      "banner_kind_check",
      sql`${table.kind} IN ('text', 'image')`
    ),
    colorCheck: check(
      "banner_color_check",
      sql`${table.color} IN ('blue', 'ink', 'pink', 'mint', 'yellow')`
    ),
  })
);

/** One stay in the 3D town. No address and no browser name. */
export const townVisits = pgTable(
  "townVisit",
  {
    /** The browser makes it, new for each stay. */
    id: uuid("id").primaryKey(),
    userId: text("userId").references(() => users.id, { onDelete: "set null" }),
    startedAt: timestamp("startedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    seconds: integer("seconds").notNull().default(0),
    /** Items that went into the cart. */
    added: integer("added").notNull().default(0),
  },
  (table) => ({
    startedIdx: index("town_visit_started_idx").on(table.startedAt),
  })
);

/** A customer in the 3D town: their cranes and their study room. */
export const townProfiles = pgTable(
  "townProfile",
  {
    userId: text("userId")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    cranes: integer("cranes").notNull().default(0),
    /** "fox:rose", as in lib/town/character.ts. */
    look: text("look"),
    /** A Layout of lib/town/home.ts. It is checked again at each read. */
    layout: jsonb("layout"),
    shareCode: text("shareCode").unique(),
    showName: boolean("showName").notNull().default(false),
    showBought: boolean("showBought").notNull().default(false),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    cranesCheck: check("town_cranes_not_negative", sql`${table.cranes} >= 0`),
  })
);

const townUser = () =>
  text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

/** A crane counts once: the key is the customer, the day and the place. */
export const craneClaims = pgTable(
  "craneClaim",
  {
    userId: townUser(),
    /** "2027-01-02", in Vietnam time. */
    day: text("day").notNull(),
    spot: integer("spot").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.day, table.spot] }),
  })
);

export const questClaims = pgTable(
  "questClaim",
  { userId: townUser(), day: text("day").notNull() },
  (table) => ({ pk: primaryKey({ columns: [table.userId, table.day] }) })
);

export const decorationsOwned = pgTable(
  "decorationOwned",
  {
    userId: townUser(),
    /** An id of lib/town/decorations.ts. */
    item: text("item").notNull(),
  },
  (table) => ({ pk: primaryKey({ columns: [table.userId, table.item] }) })
);

/** What a milestone in town gives. The migration makes a row for each one. */
export const rewardSettings = pgTable(
  "rewardSetting",
  {
    milestone: text("milestone", { enum: MILESTONES }).primaryKey(),
    active: boolean("active").notNull().default(false),
    /** In VND. */
    amount: integer("amount").notNull(),
    minOrder: integer("minOrder").notNull(),
    /** How long a code lives. */
    days: integer("days").notNull(),
    /** The most codes in one month of Vietnam. */
    monthlyLimit: integer("monthlyLimit").notNull(),
  },
  (table) => ({
    // The shop still gets its smallest order after the discount.
    valuesCheck: check(
      "reward_values_check",
      sql`${table.amount} > 0 AND ${table.minOrder} >= ${table.amount} + 15000 AND ${table.days} > 0 AND ${table.monthlyLimit} > 0`
    ),
  })
);

/** One code for each customer and milestone, for ever. */
export const rewardClaims = pgTable(
  "rewardClaim",
  {
    userId: townUser(),
    milestone: text("milestone", { enum: MILESTONES }).notNull(),
    /** Null: an admin deleted the code. The customer gets no second one. */
    codeId: text("codeId").references(() => discountCode.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.milestone] }),
    monthIdx: index("reward_claim_month_idx").on(
      table.milestone,
      table.createdAt
    ),
  })
);

export const flashSale = pgTable(
  "flashSale",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    startsAt: timestamp("startsAt", { withTimezone: true }).notNull(),
    endsAt: timestamp("endsAt", { withTimezone: true }).notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    rangeCheck: check(
      "flash_sale_range_check",
      sql`${table.endsAt} > ${table.startsAt}`
    ),
  })
);

export const flashSaleItem = pgTable(
  "flashSaleItem",
  {
    id: serial("id").primaryKey(),
    saleId: integer("saleId")
      .notNull()
      .references(() => flashSale.id, { onDelete: "cascade" }),
    productId: integer("productId")
      .notNull()
      .references(() => Product.id, { onDelete: "restrict" }),
    salePrice: integer("salePrice").notNull(),
    // null: no limit on the slots.
    slots: integer("slots"),
    // The units that unpaid and paid orders hold.
    taken: integer("taken").notNull().default(0),
  },
  (table) => ({
    saleProduct: uniqueIndex("flash_sale_item_sale_product").on(
      table.saleId,
      table.productId
    ),
    productIdx: index("flash_sale_item_product_idx").on(table.productId),
    priceCheck: check(
      "flash_sale_item_price_check",
      sql`${table.salePrice} > 0`
    ),
    takenCheck: check(
      "flash_sale_item_taken_check",
      sql`${table.taken} >= 0 AND (${table.slots} IS NULL OR ${table.taken} <= ${table.slots})`
    ),
  })
);

export const flashSaleRelations = relations(flashSale, ({ many }) => ({
  items: many(flashSaleItem),
}));

export const flashSaleItemRelations = relations(flashSaleItem, ({ one }) => ({
  sale: one(flashSale, {
    fields: [flashSaleItem.saleId],
    references: [flashSale.id],
  }),
  product: one(Product, {
    fields: [flashSaleItem.productId],
    references: [Product.id],
  }),
}));
