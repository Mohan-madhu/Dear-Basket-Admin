export const MENU_KIND = {
  DAILY_MILK: "daily_milk",
  DEAR_KITCHEN: "dear_kitchen",
  GROCERY: "grocery",
};

const normalizeMenuText = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const normalizeMenuIcon = (value) => String(value || "").trim().toLowerCase();

export const getMenuKind = (menu) => {
  if (!menu) return null;

  const name = normalizeMenuText(menu.name || menu.menuname);
  const icon = normalizeMenuIcon(menu.icon);

  if (
    name === "daily milk" ||
    name === "dear milk" ||
    name.includes("daily milk")
  ) {
    return MENU_KIND.DAILY_MILK;
  }

  if (
    name === "dear foodie" ||
    name === "dear kitchen" ||
    name.includes("dear foodie") ||
    name.includes("dear kitchen")
  ) {
    return MENU_KIND.DEAR_KITCHEN;
  }

  if (icon === "water") return MENU_KIND.DAILY_MILK;
  if (icon === "fast-food") return MENU_KIND.DEAR_KITCHEN;

  return MENU_KIND.GROCERY;
};

export const isSpecialMenuKind = (kind) =>
  kind === MENU_KIND.DAILY_MILK || kind === MENU_KIND.DEAR_KITCHEN;

export const isSpecialMenu = (menu) => isSpecialMenuKind(getMenuKind(menu));

export const getMenuBrandTitle = (menu) => {
  const kind = getMenuKind(menu);

  if (kind === MENU_KIND.DAILY_MILK) return "Dear Milk";
  if (kind === MENU_KIND.DEAR_KITCHEN) return "Dear Kitchen";
  return "Dear Basket";
};
