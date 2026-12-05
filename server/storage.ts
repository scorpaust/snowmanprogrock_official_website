import {
  type User,
  type InsertUser,
  type UserProfile,
  type InsertUserProfile,
  type News,
  type InsertNews,
  type Event,
  type InsertEvent,
  type Gallery,
  type InsertGallery,
  type Contact,
  type InsertContact,
  type Biography,
  type InsertBiography,
  type SpotifySettings,
  type InsertSpotifySettings,
  type Category,
  type InsertCategory,
  type Product,
  type InsertProduct,
  type Order,
  type InsertOrder,
  type OrderItem,
  type InsertOrderItem,
  type Comment,
  type InsertComment,
  type BandMember,
  type InsertBandMember,
  type DownloadToken,
  type InsertDownloadToken,
  users,
  userProfiles,
  news,
  events,
  gallery,
  contacts,
  biography,
  spotifySettings,
  categories,
  products,
  orders,
  orderItems,
  comments,
  bandMembers,
  downloadTokens,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";

export interface IStorage {
  // Users
  getAllUsers(): Promise<User[]>;
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;
  endUserSessions(id: string, exceptSid: string): Promise<void>;

  // News
  getAllNews(): Promise<News[]>;
  getNewsById(id: string): Promise<News | undefined>;
  createNews(news: InsertNews): Promise<News>;
  updateNews(id: string, news: Partial<InsertNews>): Promise<News | undefined>;
  deleteNews(id: string): Promise<boolean>;

  // Events
  getAllEvents(): Promise<Event[]>;
  getEventById(id: string): Promise<Event | undefined>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: string, event: Partial<InsertEvent>): Promise<Event | undefined>;
  deleteEvent(id: string): Promise<boolean>;

  // Gallery
  getAllGallery(): Promise<Gallery[]>;
  getGalleryById(id: string): Promise<Gallery | undefined>;
  createGalleryItem(item: InsertGallery): Promise<Gallery>;
  updateGalleryItem(id: string, item: Partial<InsertGallery>): Promise<Gallery | undefined>;
  deleteGalleryItem(id: string): Promise<boolean>;

  // Contacts
  getAllContacts(): Promise<Contact[]>;
  getContactById(id: string): Promise<Contact | undefined>;
  createContact(contact: InsertContact): Promise<Contact>;
  updateContactStatus(id: string, status: string): Promise<Contact | undefined>;
  deleteContact(id: string): Promise<void>;

  // Biography
  getBiography(): Promise<Biography | undefined>;
  updateBiography(bio: InsertBiography): Promise<Biography>;

  // Spotify Settings
  getSpotifySettings(): Promise<SpotifySettings | undefined>;
  updateSpotifySettings(settings: InsertSpotifySettings): Promise<SpotifySettings>;

  // Categories
  getAllCategories(): Promise<Category[]>;
  getCategoryById(id: string): Promise<Category | undefined>;
  getCategoryBySlug(slug: string): Promise<Category | undefined>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: string, category: Partial<InsertCategory>): Promise<Category | undefined>;
  deleteCategory(id: string): Promise<boolean>;

  // Products
  getAllProducts(): Promise<Product[]>;
  getProductById(id: string): Promise<Product | undefined>;
  getProductsByCategory(categoryId: string): Promise<Product[]>;
  getActiveProducts(): Promise<Product[]>;
  getFeaturedProducts(): Promise<Product[]>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: string, product: Partial<InsertProduct>): Promise<Product | undefined>;
  deleteProduct(id: string): Promise<boolean>;

  // Orders
  getAllOrders(): Promise<Order[]>;
  getOrderById(id: string): Promise<Order | undefined>;
  getOrderByOrderNumber(orderNumber: string): Promise<Order | undefined>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, order: Partial<InsertOrder>): Promise<Order | undefined>;
  updateOrderStatus(id: string, status: string): Promise<Order | undefined>;

  // Order Items
  getOrderItemsByOrderId(orderId: string): Promise<OrderItem[]>;
  createOrderItem(item: InsertOrderItem): Promise<OrderItem>;

  // Comments
  getAllComments(): Promise<Comment[]>;
  isReferencedUpload(id: string): Promise<boolean>;
  getApprovedComments(contentType: string, contentId: string): Promise<Comment[]>;
  getCommentById(id: string): Promise<Comment | undefined>;
  createComment(comment: InsertComment): Promise<Comment>;
  updateComment(id: string, comment: Partial<InsertComment>): Promise<Comment | undefined>;
  deleteComment(id: string): Promise<boolean>;

  // Band Members
  getAllBandMembers(): Promise<BandMember[]>;
  getBandMemberById(id: string): Promise<BandMember | undefined>;
  createBandMember(member: InsertBandMember): Promise<BandMember>;
  updateBandMember(id: string, member: Partial<InsertBandMember>): Promise<BandMember | undefined>;
  deleteBandMember(id: string): Promise<boolean>;

  // User Profiles (Customer accounts)
  getAllUserProfiles(): Promise<UserProfile[]>;
  getUserProfileById(id: string): Promise<UserProfile | undefined>;
  getUserProfileByEmail(email: string): Promise<UserProfile | undefined>;
  createUserProfile(profile: InsertUserProfile): Promise<UserProfile>;
  updateUserProfile(id: string, profile: Partial<InsertUserProfile>): Promise<UserProfile | undefined>;
  deleteUserProfile(id: string): Promise<boolean>;
  incrementUserProfileComments(id: string): Promise<UserProfile | undefined>;
  getOrdersByUserProfileId(userId: string): Promise<Order[]>;

  // Download Tokens
  createDownloadToken(token: InsertDownloadToken): Promise<DownloadToken>;
  getDownloadTokenByToken(token: string): Promise<DownloadToken | undefined>;
  getDownloadTokensByOrderItem(orderItemId: string): Promise<DownloadToken[]>;
  getDownloadTokensByUser(userId: string): Promise<DownloadToken[]>;
  incrementDownloadCount(id: string): Promise<DownloadToken | undefined>;
}

export class LastAdminError extends Error {
  constructor() {
    super("Tem de existir pelo menos um administrador ativo.");
  }
}

// Bloqueia as linhas: duas alterações ao mesmo tempo não deixam o site sem administrador.
async function lockActiveAdmins(tx: Pick<typeof db, "select">): Promise<string[]> {
  const rows = await tx.select({ id: users.id }).from(users)
    .where(and(eq(users.role, "admin"), eq(users.isActive, 1))).orderBy(users.id).for("update");
  return rows.map((r) => r.id);
}

function assertNotLastAdmin(admins: string[], id: string) {
  if (admins.length === 1 && admins[0] === id) throw new LastAdminError();
}

export class DbStorage implements IStorage {
  async getAllUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async updateUser(id: string, updates: Partial<InsertUser>): Promise<User | undefined> {
    return db.transaction(async (tx) => {
      const admins = await lockActiveAdmins(tx);
      if ((updates.role && updates.role !== "admin") || updates.isActive === 0) assertNotLastAdmin(admins, id);
      const result = await tx.update(users).set(updates).where(eq(users.id, id)).returning();
      return result[0];
    });
  }

  async deleteUser(id: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      assertNotLastAdmin(await lockActiveAdmins(tx), id);
      const result = await tx.delete(users).where(eq(users.id, id)).returning();
      return result.length > 0;
    });
  }

  async endUserSessions(id: string, exceptSid: string): Promise<void> {
    await db.execute(sql`DELETE FROM user_sessions WHERE sess->>'userId' = ${id} AND sid <> ${exceptSid}`);
  }

  async getAllNews(): Promise<News[]> {
    return db.select().from(news).orderBy(desc(news.publishedAt));
  }

  async getNewsById(id: string): Promise<News | undefined> {
    const result = await db.select().from(news).where(eq(news.id, id)).limit(1);
    return result[0];
  }

  async createNews(insertNews: InsertNews): Promise<News> {
    const result = await db.insert(news).values(insertNews).returning();
    return result[0];
  }

  async updateNews(id: string, updates: Partial<InsertNews>): Promise<News | undefined> {
    const result = await db.update(news).set(updates).where(eq(news.id, id)).returning();
    return result[0];
  }

  async deleteNews(id: string): Promise<boolean> {
    const result = await db.delete(news).where(eq(news.id, id)).returning();
    return result.length > 0;
  }

  async getAllEvents(): Promise<Event[]> {
    return db.select().from(events).orderBy(desc(events.eventDate));
  }

  async getEventById(id: string): Promise<Event | undefined> {
    const result = await db.select().from(events).where(eq(events.id, id)).limit(1);
    return result[0];
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const result = await db.insert(events).values(insertEvent).returning();
    return result[0];
  }

  async updateEvent(id: string, updates: Partial<InsertEvent>): Promise<Event | undefined> {
    const result = await db.update(events).set(updates).where(eq(events.id, id)).returning();
    return result[0];
  }

  async deleteEvent(id: string): Promise<boolean> {
    const result = await db.delete(events).where(eq(events.id, id)).returning();
    return result.length > 0;
  }

  async getAllGallery(): Promise<Gallery[]> {
    return db.select().from(gallery).orderBy(desc(gallery.uploadedAt));
  }

  async getGalleryById(id: string): Promise<Gallery | undefined> {
    const result = await db.select().from(gallery).where(eq(gallery.id, id)).limit(1);
    return result[0];
  }

  async createGalleryItem(insertGallery: InsertGallery): Promise<Gallery> {
    const result = await db.insert(gallery).values(insertGallery).returning();
    return result[0];
  }

  async updateGalleryItem(id: string, updates: Partial<InsertGallery>): Promise<Gallery | undefined> {
    const result = await db.update(gallery).set(updates).where(eq(gallery.id, id)).returning();
    return result[0];
  }

  async deleteGalleryItem(id: string): Promise<boolean> {
    const result = await db.delete(gallery).where(eq(gallery.id, id)).returning();
    return result.length > 0;
  }

  async getAllContacts(): Promise<Contact[]> {
    return db.select().from(contacts).orderBy(desc(contacts.createdAt));
  }

  async getContactById(id: string): Promise<Contact | undefined> {
    const result = await db.select().from(contacts).where(eq(contacts.id, id)).limit(1);
    return result[0];
  }

  async createContact(insertContact: InsertContact): Promise<Contact> {
    const prefix = insertContact.type;
    const ticketId = `${prefix}_${randomUUID().substring(0, 8).toUpperCase()}`;
    
    const result = await db.insert(contacts).values({
      ...insertContact,
      ticketId,
    }).returning();
    return result[0];
  }

  async updateContactStatus(id: string, status: string): Promise<Contact | undefined> {
    const result = await db.update(contacts)
      .set({ status, updatedAt: new Date() })
      .where(eq(contacts.id, id))
      .returning();
    return result[0];
  }

  async deleteContact(id: string): Promise<void> {
    await db.delete(contacts).where(eq(contacts.id, id));
  }

  async getBiography(): Promise<Biography | undefined> {
    const result = await db.select().from(biography).limit(1);
    return result[0];
  }

  async updateBiography(insertBio: InsertBiography): Promise<Biography> {
    const existing = await this.getBiography();
    if (existing) {
      const result = await db.update(biography)
        .set({ ...insertBio, updatedAt: new Date() })
        .where(eq(biography.id, existing.id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(biography).values(insertBio).returning();
      return result[0];
    }
  }

  async getSpotifySettings(): Promise<SpotifySettings | undefined> {
    const result = await db.select().from(spotifySettings).limit(1);
    return result[0];
  }

  async updateSpotifySettings(insertSettings: InsertSpotifySettings): Promise<SpotifySettings> {
    const existing = await this.getSpotifySettings();
    if (existing) {
      const result = await db.update(spotifySettings)
        .set({ ...insertSettings, updatedAt: new Date() })
        .where(eq(spotifySettings.id, existing.id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(spotifySettings).values(insertSettings).returning();
      return result[0];
    }
  }

  // Categories
  async getAllCategories(): Promise<Category[]> {
    return db.select().from(categories).orderBy(categories.name);
  }

  async getCategoryById(id: string): Promise<Category | undefined> {
    const result = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
    return result[0];
  }

  async getCategoryBySlug(slug: string): Promise<Category | undefined> {
    const result = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
    return result[0];
  }

  async createCategory(insertCat: InsertCategory): Promise<Category> {
    const result = await db.insert(categories).values(insertCat).returning();
    return result[0];
  }

  async updateCategory(id: string, updates: Partial<InsertCategory>): Promise<Category | undefined> {
    const result = await db.update(categories).set(updates).where(eq(categories.id, id)).returning();
    return result[0];
  }

  async deleteCategory(id: string): Promise<boolean> {
    const result = await db.delete(categories).where(eq(categories.id, id)).returning();
    return result.length > 0;
  }

  // Products
  async getAllProducts(): Promise<Product[]> {
    return db.select().from(products).orderBy(desc(products.createdAt));
  }

  async getProductById(id: string): Promise<Product | undefined> {
    const result = await db.select().from(products).where(eq(products.id, id)).limit(1);
    return result[0];
  }

  async getProductsByCategory(categoryId: string): Promise<Product[]> {
    return db.select().from(products).where(eq(products.categoryId, categoryId)).orderBy(products.name);
  }

  async getActiveProducts(): Promise<Product[]> {
    return db.select().from(products).where(eq(products.isActive, 1)).orderBy(desc(products.featured), products.name);
  }

  async getFeaturedProducts(): Promise<Product[]> {
    return db.select().from(products).where(eq(products.featured, 1)).orderBy(products.name);
  }

  async createProduct(insertProd: InsertProduct): Promise<Product> {
    const result = await db.insert(products).values(insertProd).returning();
    return result[0];
  }

  async updateProduct(id: string, updates: Partial<InsertProduct>): Promise<Product | undefined> {
    const result = await db.update(products)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    return result[0];
  }

  // Um produto já vendido fica só escondido: o histórico tem de se manter.
  async deleteProduct(id: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [product] = await tx.select({ id: products.id }).from(products).where(eq(products.id, id)).for("update");
      if (!product) return false;
      const [sold] = await tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.productId, id)).limit(1);
      if (sold) {
        await tx.update(products).set({ isActive: 0, updatedAt: new Date() }).where(eq(products.id, id));
      } else {
        await tx.delete(comments).where(and(eq(comments.contentId, id), eq(comments.contentType, "product")));
        await tx.delete(products).where(eq(products.id, id));
      }
      return true;
    });
  }

  // Orders
  async getAllOrders(): Promise<Order[]> {
    return db.select().from(orders).orderBy(desc(orders.createdAt));
  }

  async getOrderById(id: string): Promise<Order | undefined> {
    const result = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    return result[0];
  }

  async getOrderByOrderNumber(orderNumber: string): Promise<Order | undefined> {
    const result = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
    return result[0];
  }

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const orderNumber = `ORD-${new Date().toISOString().split('T')[0].replace(/-/g, '')}-${randomUUID().substring(0, 6).toUpperCase()}`;
    const result = await db.insert(orders).values({ ...insertOrder, orderNumber }).returning();
    return result[0];
  }

  async updateOrder(id: string, updates: Partial<InsertOrder>): Promise<Order | undefined> {
    const result = await db.update(orders)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return result[0];
  }

  async updateOrderStatus(id: string, status: string): Promise<Order | undefined> {
    const result = await db.update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return result[0];
  }

  // Order Items
  async getOrderItemsByOrderId(orderId: string): Promise<OrderItem[]> {
    return db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  }

  async createOrderItem(insertItem: InsertOrderItem): Promise<OrderItem> {
    const result = await db.insert(orderItems).values(insertItem).returning();
    return result[0];
  }

  // Comments
  async getApprovedComments(contentType: string, contentId: string): Promise<Comment[]> {
    return db.select().from(comments)
      .where(and(eq(comments.contentType, contentType), eq(comments.contentId, contentId), eq(comments.isApproved, 1)))
      .orderBy(desc(comments.createdAt));
  }

  // O ficheiro antigo ainda é usado por algum conteúdo?
  async isReferencedUpload(id: string): Promise<boolean> {
    const path = `/objects/uploads/${id}`;
    const result = await db.execute(sql`
      SELECT 1 FROM news WHERE ${path} = ANY(images)
      UNION ALL SELECT 1 FROM gallery WHERE url = ${path} OR thumbnail = ${path}
      UNION ALL SELECT 1 FROM band_members WHERE image = ${path}
      UNION ALL SELECT 1 FROM biography WHERE band_image = ${path}
      UNION ALL SELECT 1 FROM products WHERE ${path} = ANY(images) OR digital_file_url = ${path}
      UNION ALL SELECT 1 FROM user_profiles WHERE avatar = ${path}
      LIMIT 1`);
    return result.rows.length > 0;
  }

  async getAllComments(): Promise<Comment[]> {
    return db.select().from(comments).orderBy(desc(comments.createdAt));
  }

  async getCommentById(id: string): Promise<Comment | undefined> {
    const result = await db.select().from(comments).where(eq(comments.id, id)).limit(1);
    return result[0];
  }

  async createComment(insertComment: InsertComment): Promise<Comment> {
    const result = await db.insert(comments).values(insertComment).returning();
    return result[0];
  }

  async updateComment(id: string, updates: Partial<InsertComment>): Promise<Comment | undefined> {
    const result = await db.update(comments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(comments.id, id))
      .returning();
    return result[0];
  }

  async deleteComment(id: string): Promise<boolean> {
    const result = await db.delete(comments).where(eq(comments.id, id)).returning();
    return result.length > 0;
  }

  // Band Members
  async getAllBandMembers(): Promise<BandMember[]> {
    return db.select().from(bandMembers).orderBy(bandMembers.displayOrder);
  }

  async getBandMemberById(id: string): Promise<BandMember | undefined> {
    const result = await db.select().from(bandMembers).where(eq(bandMembers.id, id)).limit(1);
    return result[0];
  }

  async createBandMember(insertMember: InsertBandMember): Promise<BandMember> {
    const result = await db.insert(bandMembers).values(insertMember).returning();
    return result[0];
  }

  async updateBandMember(id: string, updates: Partial<InsertBandMember>): Promise<BandMember | undefined> {
    const result = await db.update(bandMembers)
      .set(updates)
      .where(eq(bandMembers.id, id))
      .returning();
    return result[0];
  }

  async deleteBandMember(id: string): Promise<boolean> {
    const result = await db.delete(bandMembers).where(eq(bandMembers.id, id)).returning();
    return result.length > 0;
  }

  // User Profiles (Customer accounts)
  async getAllUserProfiles(): Promise<UserProfile[]> {
    return db.select().from(userProfiles).orderBy(desc(userProfiles.createdAt));
  }

  async getUserProfileById(id: string): Promise<UserProfile | undefined> {
    const result = await db.select().from(userProfiles).where(eq(userProfiles.id, id)).limit(1);
    return result[0];
  }

  async getUserProfileByEmail(email: string): Promise<UserProfile | undefined> {
    const result = await db.select().from(userProfiles).where(eq(userProfiles.email, email)).limit(1);
    return result[0];
  }

  async createUserProfile(insertProfile: InsertUserProfile): Promise<UserProfile> {
    const result = await db.insert(userProfiles).values(insertProfile).returning();
    return result[0];
  }

  async updateUserProfile(id: string, updates: Partial<InsertUserProfile>): Promise<UserProfile | undefined> {
    const result = await db.update(userProfiles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userProfiles.id, id))
      .returning();
    return result[0];
  }

  async deleteUserProfile(id: string): Promise<boolean> {
    const result = await db.delete(userProfiles).where(eq(userProfiles.id, id)).returning();
    return result.length > 0;
  }

  async incrementUserProfileComments(id: string): Promise<UserProfile | undefined> {
    const profile = await this.getUserProfileById(id);
    if (!profile) return undefined;
    const result = await db.update(userProfiles)
      .set({ totalComments: profile.totalComments + 1, updatedAt: new Date() })
      .where(eq(userProfiles.id, id))
      .returning();
    return result[0];
  }

  async getOrdersByUserProfileId(userId: string): Promise<Order[]> {
    return db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt));
  }

  async createDownloadToken(token: InsertDownloadToken): Promise<DownloadToken> {
    const result = await db.insert(downloadTokens).values(token).returning();
    return result[0];
  }

  async getDownloadTokenByToken(token: string): Promise<DownloadToken | undefined> {
    const result = await db.select().from(downloadTokens).where(eq(downloadTokens.token, token));
    return result[0];
  }

  async getDownloadTokensByOrderItem(orderItemId: string): Promise<DownloadToken[]> {
    return db.select().from(downloadTokens).where(eq(downloadTokens.orderItemId, orderItemId));
  }

  async getDownloadTokensByUser(userId: string): Promise<DownloadToken[]> {
    return db.select().from(downloadTokens).where(eq(downloadTokens.userId, userId)).orderBy(desc(downloadTokens.createdAt));
  }

  async incrementDownloadCount(id: string): Promise<DownloadToken | undefined> {
    const existing = await db.select().from(downloadTokens).where(eq(downloadTokens.id, id));
    if (!existing[0]) return undefined;
    const result = await db.update(downloadTokens)
      .set({ downloadsUsed: existing[0].downloadsUsed + 1 })
      .where(eq(downloadTokens.id, id))
      .returning();
    return result[0];
  }
}

export const storage: IStorage = new DbStorage();
