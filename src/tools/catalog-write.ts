// Write tools for catalog DATA — products, product categories, blog categories — so a
// generated site has real content to render (grid-product / grid-category / post-list
// bindings resolve only when these exist). Articles already have create_article.
//
// The category endpoints are COMMAND-based and the CALLER must generate the new id
// (the response is a generic {code:success}), so we mint a UUID and return it.
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { WebcakeCmsApi } from "../api.js";
import type { Handle } from "../server.js";
import { seoSchema, mergeSeoTags } from "./articles.js";

const variationSpec = z.object({
  retail_price: z.number().describe("Selling price (what the customer pays)"),
  original_price: z.number().optional().describe("List/compare-at price (defaults to retail_price)"),
  remain_quantity: z.number().optional().describe("Stock quantity (default 100)"),
  custom_id: z.string().optional().describe("SKU for this variation (auto-generated if omitted)"),
  images: z.array(z.string()).optional().describe("Hosted image URLs for this variation"),
  weight: z.number().optional().describe("Weight in grams (default 0)"),
  fields: z
    .array(z.object({ name: z.string(), value: z.string() }))
    .optional()
    .describe("Attribute values for this variation, e.g. [{name:'Color',value:'Đen'},{name:'Size',value:'M'}]"),
});

/** Normalize an attribute value to its keyword key (DEN for "Đen", TRANG for "Trắng", S for "S") —
 *  the form the storefront variation selector uses. Strips Vietnamese diacritics + uppercases. */
function attrKeyValue(v: string): string {
  return String(v)
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Cartesian product of N lists — used to expand attribute axes into one variation per combo. */
function cartesian<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>((acc, cur) => acc.flatMap((a) => cur.map((b) => [...a, b])), [[]]);
}

/** Merge SEO fields into the product's meta_tags, resending its current slug (see setProductSeo). */
async function applyProductSeo(api: WebcakeCmsApi, id: string, seo: Record<string, any>) {
  const res: any = await api.getProduct(id);
  const p = res?.data || res?.product || res;
  await api.setProductSeo(id, mergeSeoTags(seo, p?.meta_tags || []), p?.slug ?? null);
}

/** Find a category's current meta_tags in a list response (flat or tree-shaped). */
function findMetaTags(res: any, id: string): any[] {
  const stack: any[] = [res];
  while (stack.length) {
    const x = stack.pop();
    if (Array.isArray(x)) stack.push(...x);
    else if (x && typeof x === "object") {
      if (x.id === id && "meta_tags" in x) return x.meta_tags || [];
      stack.push(...Object.values(x).filter((v) => v && typeof v === "object"));
    }
  }
  return [];
}

export function registerCatalogWriteTools(server: McpServer, api: WebcakeCmsApi, handle: Handle) {
  server.tool(
    "create_product",
    `Create a product so the storefront has real merchandise (grid-product / slider-product bindings need this).
Simple use: pass name + price (+ images, category_ids). One default variation with the price/stock is created for you.
Advanced use: pass attributes (e.g. Color/Size) + variations for a multi-SKU product.
Images must be HOSTED URLs — get them from search_images or upload_images first. The backend generates id, slug and publishes the product.
SEO: set it afterwards with update_product({ product_id, seo }).`,
    {
      name: z.string().describe("Product name"),
      price: z.number().optional().describe("Selling price (used when you don't pass variations). Required unless variations are given."),
      original_price: z.number().optional().describe("List/compare-at price for the simple single-variation case"),
      stock: z.number().default(100).describe("Stock quantity for the simple single-variation case"),
      sku: z.string().optional().describe("SKU / custom_id for the simple case (auto-generated if omitted)"),
      images: z.array(z.string()).optional().describe("Hosted image URLs (search_images/upload_images). First image becomes the product thumbnail."),
      description: z.string().optional().describe("Full product description (HTML allowed) — binds to product::description on the detail page."),
      short_description: z.string().optional().describe("Short description / tagline (HTML allowed) — binds to product::short_description on cards + the detail page. Set this so cards aren't blank."),
      category_ids: z.array(z.string()).optional().describe("Product category IDs to file the product under (from create_product_category / list_categories)"),
      attributes: z
        .array(z.object({ name: z.string(), values: z.array(z.string()) }))
        .optional()
        .describe("Variant axes, e.g. [{name:'Color',values:['Đen','Trắng']},{name:'Size',values:['S','M','L']}]"),
      variations: z.array(variationSpec).optional().describe("Explicit per-SKU variations. Omit to auto-build one from price/stock/sku."),
    },
    ({ name, price, original_price, stock, sku, images, description, short_description, category_ids, attributes, variations }) =>
      handle(async () => {
        let vars = variations;
        // Enrich attribute axes with the id + keyword shape the storefront variation selector
        // needs (a raw {name,values} declares the axis but attaches it to no variation).
        const attrDefs = (attributes || []).map((a: any) => ({
          id: randomUUID(),
          name: a.name,
          values: a.values,
          keyword: (a.values || []).map((v: string) => ({ keyValue: attrKeyValue(v), value: v })),
        }));

        if (!vars || !vars.length) {
          if (price == null) throw new Error("Provide `price` (or explicit `variations`) to create a product.");
          if (attrDefs.length) {
            // Expand the attribute axes into ONE variation per value-combination, each carrying
            // `fields` — otherwise the axis is declared but bound to nothing (not selectable).
            const axisLists: { name: string; value: string }[][] = attrDefs.map((a) =>
              (a.values as string[]).map((v: string) => ({ name: a.name as string, value: v })),
            );
            const combos = cartesian(axisLists);
            vars = combos.map((combo) => ({
              custom_id: `SKU-${randomUUID().slice(0, 8)}`,
              retail_price: price,
              original_price: original_price ?? price,
              remain_quantity: stock ?? 100,
              images: images || [],
              weight: 0,
              fields: combo.map((c) => ({ id: randomUUID(), name: c.name, value: c.value })),
              is_hidden: false,
            }));
          } else {
            vars = [
              {
                custom_id: sku || `SKU-${randomUUID().slice(0, 8)}`,
                retail_price: price,
                original_price: original_price ?? price,
                remain_quantity: stock ?? 100,
                images: images || [],
                weight: 0,
                fields: [],
              },
            ];
          }
        } else {
          // Normalise: fill SKU / original_price / stock defaults per variation; mint field ids.
          vars = vars.map((v) => ({
            custom_id: v.custom_id || `SKU-${randomUUID().slice(0, 8)}`,
            retail_price: v.retail_price,
            original_price: v.original_price ?? v.retail_price,
            remain_quantity: v.remain_quantity ?? 100,
            images: v.images || [],
            weight: v.weight ?? 0,
            fields: (v.fields || []).map((f: any) => ({ id: f.id || randomUUID(), name: f.name, value: f.value })),
            is_hidden: false,
          }));
        }

        const productParams: any = {
          name,
          variations: vars,
          // These MUST be arrays — the backend does Enum.reduce over them and 500s on nil.
          // (product_attributes is reduced by get_all_attrs on the storefront product-attrs
          //  endpoint, so it must be [] — never omitted — even for a no-variation product.)
          categories: category_ids || [],
          ribbons: [],
          product_attributes: attrDefs,
          ...(description ? { description } : {}),
          // short_description is an ARRAY of {description} blocks on the real product shape.
          ...(short_description ? { short_description: [{ description: short_description }] } : {}),
          ...(images && images.length ? { image: images[0] } : {}),
        };

        const res: any = await api.createProduct(productParams);
        // Success response is { product: {...} } at the top level (not under data).
        const prod = res?.product || res?.data?.product || res?.data?.attributes || res?.data || {};
        const productId = prod?.id || null;
        return {
          success: true,
          product_id: productId,
          name,
          slug: prod?.slug || null,
          variations: vars.length,
          categories: category_ids || [],
          raw: productId ? undefined : res, // surface raw response only if we couldn't find the id
        };
      })
  );

  server.tool(
    "create_product_category",
    `Create a product category (so grid-category / a category page has something to show, and products can be filed under it).
Returns the new category id — pass it to create_product's category_ids. Image must be a hosted URL.
SEO: set it afterwards with update_product_category({ id, seo }).`,
    {
      name: z.string().describe("Category name"),
      image: z.string().optional().describe("Hosted image URL for the category card"),
      description: z.string().optional().describe("Category description"),
      parent_id: z.string().optional().describe("Parent category id for a sub-category"),
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase letters, digits and dashes").max(120).optional()
        .describe("URL slug: the category opens at /categories/<slug> (a cloned site's menu links point at its source collection's handle)"),
    },
    ({ name, image, description, parent_id, slug }) =>
      handle(async () => {
        const id = randomUUID();
        const commands: any[] = [
          { name: "create_category", data: { id, name, ...(parent_id ? { parent_id } : {}) } },
        ];
        if (slug) commands.push({ name: "set_category_custom_slug", data: { id, custom_slug: slug } });
        if (image) commands.push({ name: "image_category", data: { id, image } });
        if (description) {
          commands.push({
            name: "multi_description",
            data: { id, multi_description: [{ id: randomUUID(), title: name, description }] },
          });
        }

        await api.createProductCategory(commands);
        return { success: true, category_id: id, name, ...(parent_id ? { parent_id } : {}), ...(slug ? { slug } : {}) };
      })
  );

  server.tool(
    "create_blog_category",
    `Create a blog/article category. Returns the new category id — pass it to create_article's category_id so posts are grouped (post-list / blog pages bind to it). Image must be a hosted URL.
SEO: set it afterwards with update_blog_category({ id, seo }).`,
    {
      name: z.string().describe("Blog category name"),
      image: z.string().optional().describe("Hosted image URL"),
      description: z.string().optional().describe("Category description"),
    },
    ({ name, image, description }) =>
      handle(async () => {
        const id = randomUUID();
        const commands: any[] = [{ name: "create_category", data: { id, name } }];
        if (description) commands.push({ name: "description_category", data: { id, description } });
        if (image) commands.push({ name: "image_category", data: { id, image } });

        await api.createBlogCategory(commands);
        return { success: true, category_id: id, name };
      })
  );

  server.tool(
    "update_blog_category",
    "Update a blog/article category (name, description, image, slug, SEO). Pass id + fields to change.",
    {
      id: z.string().describe("Blog category id"),
      name: z.string().optional().describe("New name"),
      description: z.string().optional().describe("New description"),
      image: z.string().optional().describe("New hosted image URL"),
      slug: z.string().optional().describe("New custom slug"),
      seo: seoSchema.describe("SEO settings to change; other existing SEO tags are kept. Pass \"\" to clear a field."),
    },
    ({ id, name, description, image, slug, seo }) =>
      handle(async () => {
        const commands: any[] = [];
        // name_category may rewrite the slug, so the custom slug goes after it.
        if (name != null) commands.push({ name: "name_category", data: { id, name } });
        if (slug != null) commands.push({ name: "set_category_custom_slug", data: { id, custom_slug: slug } });
        if (description != null) commands.push({ name: "description_category", data: { id, description } });
        if (image != null) commands.push({ name: "image_category", data: { id, image } });
        if (seo) commands.push({ name: "set_category_seo", data: { id, meta_tags: mergeSeoTags(seo, findMetaTags(await api.listBlogCategories(), id)) } });
        if (!commands.length) throw new Error("Nothing to update — pass at least one field besides id.");
        await api.updateBlogCategory(commands);
        return { success: true, category_id: id, updated: commands.map((c) => c.name) };
      })
  );

  // ── Edits: products & product categories ─────────────────────────────────────
  server.tool(
    "update_product",
    `Update an existing product. Pass product_id + only the fields to change. To change
price/stock, pass variations (get_product first to see the existing variation shape).
Images must be hosted CDN urls (search_images cdn_url / upload_images).`,
    {
      product_id: z.string().describe("Product id to update"),
      name: z.string().optional().describe("New name"),
      description: z.string().optional().describe("New description (HTML allowed)"),
      images: z.array(z.string()).optional().describe("New hosted image URLs; first becomes the thumbnail"),
      category_ids: z.array(z.string()).optional().describe("Replace the product's categories"),
      is_published: z.boolean().optional().describe("Publish/unpublish the product"),
      variations: z.array(variationSpec).optional().describe("Replace variations (price/stock/SKU per variant). Reuse existing custom_ids from get_product to edit in place."),
      seo: seoSchema.describe("SEO settings to change; other existing SEO tags and the slug are kept. Pass \"\" to clear a field."),
    },
    ({ product_id, name, description, images, category_ids, is_published, variations, seo }) =>
      handle(async () => {
        const productParams: any = { product_id };
        if (name != null) productParams.name = name;
        if (description != null) productParams.description = description;
        if (images) productParams.image = images[0];
        if (category_ids) { productParams.categories = category_ids; productParams.ribbons = []; }
        if (is_published != null) productParams.is_published = is_published;
        if (variations) {
          productParams.variations = variations.map((v) => ({
            custom_id: v.custom_id || `SKU-${randomUUID().slice(0, 8)}`,
            retail_price: v.retail_price,
            original_price: v.original_price ?? v.retail_price,
            remain_quantity: v.remain_quantity ?? 100,
            images: v.images || (images ? images : []),
            weight: v.weight ?? 0,
            fields: v.fields || [],
            is_hidden: false,
          }));
        }
        const updated = Object.keys(productParams).filter((k) => k !== "product_id");
        if (!updated.length && !seo) throw new Error("Nothing to update — pass at least one field besides product_id.");
        if (updated.length) await api.updateProduct(productParams);
        if (seo) { await applyProductSeo(api, product_id, seo); updated.push("seo"); }
        return { success: true, product_id, updated };
      })
  );

  server.tool(
    "set_product_published",
    "Publish or unpublish one or more products quickly (without a full update).",
    {
      product_ids: z.array(z.string()).describe("Product ids"),
      is_published: z.boolean().describe("true = publish (visible), false = hide"),
    },
    ({ product_ids, is_published }) =>
      handle(async () => {
        await api.setProductsPublished(product_ids.map((product_id) => ({ product_id, is_published })));
        return { success: true, product_ids, is_published };
      })
  );

  server.tool(
    "delete_product",
    "Delete one or more products by id.",
    {
      product_ids: z.array(z.string()).describe("Product ids to delete"),
    },
    ({ product_ids }) =>
      handle(async () => {
        await api.removeProducts(product_ids);
        return { success: true, deleted: product_ids };
      })
  );

  server.tool(
    "update_product_category",
    "Update a product category (name, image, description, visibility, SEO). Pass id + fields to change.",
    {
      id: z.string().describe("Category id"),
      name: z.string().optional().describe("New name"),
      image: z.string().optional().describe("New hosted image URL"),
      description: z.string().optional().describe("New description"),
      hidden: z.boolean().optional().describe("Hide (true) or show (false) the category"),
      seo: seoSchema.describe("SEO settings to change; other existing SEO tags are kept. Pass \"\" to clear a field."),
    },
    ({ id, name, image, description, hidden, seo }) =>
      handle(async () => {
        const commands: any[] = [];
        if (name != null) commands.push({ name: "name_category", data: { id, name } });
        if (image != null) commands.push({ name: "image_category", data: { id, image } });
        if (description != null) commands.push({ name: "multi_description", data: { id, multi_description: [{ id: randomUUID(), title: name || "", description }] } });
        if (hidden != null) commands.push({ name: "set_category_visible", data: { id, is_hidden: hidden } });
        if (seo) commands.push({ name: "set_category_seo", data: { id, meta_tags: mergeSeoTags(seo, findMetaTags(await api.listCategories(), id)) } });
        if (!commands.length) throw new Error("Nothing to update — pass at least one of name/image/description/hidden/seo.");
        await api.updateProductCategory(commands);
        return { success: true, category_id: id, updated: commands.map((c) => c.name) };
      })
  );

  server.tool(
    "delete_product_category",
    "Delete one or more product categories by id.",
    {
      ids: z.array(z.string()).describe("Category ids to delete"),
    },
    ({ ids }) =>
      handle(async () => {
        await api.deleteProductCategory([{ name: "bulk_delete_category", data: { ids } }]);
        return { success: true, deleted: ids };
      })
  );
}
