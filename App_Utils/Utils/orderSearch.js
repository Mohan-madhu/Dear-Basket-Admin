const parseRows = (value) => {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === "object") {
      if (Array.isArray(parsed.items)) return parsed.items;
      if (Array.isArray(parsed.orderdata)) return parsed.orderdata;
    }
    return parsed && typeof parsed === "object" ? [parsed] : [];
  } catch {
    return [];
  }
};

export const normalizePhoneNumber = (value) =>
  String(value ?? "").replace(/\D/g, "");

export const getCustomerPhoneCandidates = (record) => {
  const nestedRows = [
    ...parseRows(record?.orderdata),
    ...parseRows(record?.dailymilk_json),
  ];
  const directCandidates = [
    record?.user_mobile,
    record?.usermobile,
    record?.mobile,
    record?.phone,
    record?.phonenumber,
    record?.phoneNumber,
    record?.contactnumber,
    record?.ContactNumber,
    record?.customer_mobile,
    record?.customermobile,
    record?.customer?.mobile,
    record?.user?.mobile,
  ];
  const nestedCandidates = nestedRows.flatMap((row) => [
    row?.user_mobile,
    row?.usermobile,
    row?.mobile,
    row?.phone,
    row?.phonenumber,
    row?.contactnumber,
    row?.ContactNumber,
    row?.customer?.mobile,
    row?.user?.mobile,
  ]);

  return [...directCandidates, ...nestedCandidates]
    .map(normalizePhoneNumber)
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index);
};

export const matchesCustomerPhone = (record, query) => {
  const normalizedQuery = normalizePhoneNumber(query);
  if (!normalizedQuery) return false;
  return getCustomerPhoneCandidates(record).some((phone) =>
    phone.includes(normalizedQuery)
  );
};

const normalizeSearchValue = (value) =>
  String(value ?? "").trim().toLowerCase();

const getProductFields = (row, { includeGenericName = false } = {}) => [
  row?.productname,
  row?.productName,
  row?.itemname,
  row?.itemName,
  row?.product_name,
  row?.item_name,
  row?.itemtitle,
  row?.itemTitle,
  row?.milkname,
  row?.variantname,
  row?.variantName,
  row?.categoryname,
  row?.menuname,
  row?.typename,
  typeof row?.product === "string" ? row.product : null,
  row?.product?.productname,
  row?.product?.productName,
  row?.product?.itemname,
  row?.product?.itemName,
  row?.product?.name,
  row?.product?.variantname,
  row?.product?.categoryname,
  row?.product?.product_name,
  row?.product?.item_name,
  row?.item?.itemname,
  row?.item?.name,
  row?.title,
  includeGenericName ? row?.name : null,
];

export const getOrderProductSearchValues = (record) => {
  const directValues = getProductFields(record);
  const nestedRows = [
    ...parseRows(record?.orderdata),
    ...parseRows(record?.dailymilk_json),
  ];
  const nestedValues = nestedRows.flatMap((row) =>
    getProductFields(row, { includeGenericName: true })
  );

  const typeValues = [];
  if ([1, 2, 3].includes(Number(record?.isdailymilkuser))) {
    typeValues.push("Daily Milk");
  }
  if (
    normalizeSearchValue(record?.order_type || record?.ordertype) ===
    "kitchen_order"
  ) {
    typeValues.push("Kitchen Order");
  }

  return [
    ...new Set(
      [...directValues, ...nestedValues, ...typeValues]
        .map(normalizeSearchValue)
        .filter(Boolean)
    ),
  ];
};

export const matchesOrderProduct = (record, query) => {
  const normalizedQuery = normalizeSearchValue(query);
  if (!normalizedQuery) return false;
  return getOrderProductSearchValues(record).some((value) =>
    value.includes(normalizedQuery)
  );
};
