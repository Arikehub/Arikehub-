import {
  pgTable,
  pgEnum,
  text,
  integer,
  numeric,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";

// ----- Enums -----
export const userRole = pgEnum("user_role", ["buyer", "seller", "admin"]);
export const productCondition = pgEnum("product_condition", [
  "new",
  "used",
  "refurbished",
]);
export const orderStatus = pgEnum("order_status", [
  "pending",
  "confirmed",
  "delivered",
  "cancelled",
]);
export const adStatus = pgEnum("ad_status", [
  "pending",
  "active",
  "rejected",
  "expired",
]);

// ----- Users -----
// `id` is the Netlify Identity user id (a string), so every signed-in user maps
// to exactly one row here.
export const users = pgTable("users", {
  id: text().primaryKey(),
  email: text().notNull().unique(),
  name: text().notNull(),
  phone: text(),
  role: userRole().notNull().default("buyer"),
  avatar: text(),
  bio: text(),
  location: text(),
  whatsapp: text(),
  isVerified: boolean("is_verified").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ----- Categories -----
export const categories = pgTable("categories", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  icon: text().notNull(),
  description: text(),
  productCount: integer("product_count").notNull().default(0),
});

// ----- Products -----
export const products = pgTable("products", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: text().notNull(),
  description: text().notNull(),
  price: numeric().notNull(),
  images: jsonb().notNull().default([]),
  categoryId: integer("category_id").references(() => categories.id),
  sellerId: text("seller_id")
    .notNull()
    .references(() => users.id),
  condition: productCondition().notNull().default("new"),
  location: text().notNull(),
  isApproved: boolean("is_approved").notNull().default(false),
  isFeatured: boolean("is_featured").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  views: integer().notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ----- Orders -----
export const orders = pgTable("orders", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  buyerId: text("buyer_id")
    .notNull()
    .references(() => users.id),
  sellerId: text("seller_id")
    .notNull()
    .references(() => users.id),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  amount: numeric().notNull(),
  commission: numeric().notNull(),
  status: orderStatus().notNull().default("pending"),
  notes: text(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ----- Messages (buyer <-> seller chat) -----
export const messages = pgTable("messages", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  fromId: text("from_id")
    .notNull()
    .references(() => users.id),
  toId: text("to_id")
    .notNull()
    .references(() => users.id),
  productId: integer("product_id").references(() => products.id),
  content: text().notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ----- Reviews -----
export const reviews = pgTable("reviews", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  reviewerId: text("reviewer_id")
    .notNull()
    .references(() => users.id),
  sellerId: text("seller_id")
    .notNull()
    .references(() => users.id),
  orderId: integer("order_id").references(() => orders.id),
  rating: integer().notNull(),
  comment: text(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ----- Favorites -----
export const favorites = pgTable("favorites", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ----- Notifications -----
export const notifications = pgTable("notifications", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  title: text().notNull(),
  message: text().notNull(),
  type: text().notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ----- Advertisements -----
export const advertisements = pgTable("advertisements", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  sellerId: text("seller_id")
    .notNull()
    .references(() => users.id),
  productId: integer("product_id").references(() => products.id),
  title: text().notNull(),
  imageUrl: text("image_url"),
  targetUrl: text("target_url").notNull(),
  placement: text().notNull(),
  status: adStatus().notNull().default("pending"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  budget: numeric(),
  impressions: integer().notNull().default(0),
  clicks: integer().notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ----- Commission settings -----
export const commissionSettings = pgTable("commission_settings", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  rate: numeric().notNull().default("5.00"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: text("updated_by"),
});
