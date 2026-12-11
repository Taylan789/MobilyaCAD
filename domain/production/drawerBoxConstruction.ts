/**
 * Versioned, frontend-independent drawer-box construction domain.
 *
 * All dimensions are millimetres. The bottom panel is explicitly defined as
 * fitting between the side, front and rear panels. No slide clearance,
 * reveal, joinery, hardware, machining allowance or CNC coordinate is inferred.
 */

import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export const DRAWER_PANEL_GROUPS = [
  "sidePanels",
  "frontBackPanels",
  "bottomPanel",
  "visibleFrontPanel"
] as const;

const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
const GRAIN_DIRECTIONS = ["length", "width", "none"] as const;
const MATERIAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

export type DrawerPanelGroup = (typeof DRAWER_PANEL_GROUPS)[number];
export type DrawerGrainDirection = (typeof GRAIN_DIRECTIONS)[number];

export interface DrawerEdgeBandingEdges {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
}

export type DrawerEdgeBanding = Readonly<Record<DrawerPanelGroup, DrawerEdgeBandingEdges>>;
export type DrawerGrainDirections = Readonly<Record<DrawerPanelGroup, DrawerGrainDirection>>;

export interface DrawerPanelMaterialCatalogEntry {
  id: string;
  name: string;
  category: "panel";
  decor?: string;
  thicknessesMm: readonly number[];
  unit: "mm";
}

export interface DrawerBoxConstructionSpec {
  outerWidth: number;
  sideHeight: number;
  outerDepth: number;
  sideThickness: number;
  frontBackThickness: number;
  bottomThickness: number;
  visibleFrontWidth: number;
  visibleFrontHeight: number;
  visibleFrontThickness: number;
  quantity: number;
  material: string;
  materialId?: string;
  panelMaterialIds?: Readonly<Partial<Record<DrawerPanelGroup, string>>>;
  bottomFit: "between-sides-and-front-back";
  edgeBanding: DrawerEdgeBanding;
  grainDirection: DrawerGrainDirections;
}

export interface DrawerBoxConstructionRequest {
  schemaVersion: 1;
  furniture: { id: string };
  drawerGroup: { id: string };
  spec: DrawerBoxConstructionSpec;
  materials: readonly DrawerPanelMaterialCatalogEntry[];
}

export interface DrawerBoxConstructionPart {
  id: string;
  furnitureId: string;
  drawerGroupId: string;
  name: string;
  width: number;
  length: number;
  thickness: number;
  quantity: number;
  material: string;
  materialId?: string;
  edgeBanding: DrawerEdgeBandingEdges;
  grainDirection: DrawerGrainDirection;
}

export interface DrawerBoxConstructionResult {
  schemaVersion: 1;
  innerWidthMm: number;
  bottomLengthMm: number;
  parts: DrawerBoxConstructionPart[];
}

type RecordValue = Record<string, unknown>;

function denseDataArray(value: unknown, label: string, listMessage: string): unknown[] {
  if (!Array.isArray(value)) throw createSafeValidationError(listMessage);
  const items: unknown[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
    }
    items.push(descriptor.value);
  }
  return items;
}

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, label: string): RecordValue {
  if (!isRecord(value)) {
    throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  }
  return value;
}

function requireOnlyKeys(value: RecordValue, allowed: readonly string[], label: string): void {
  const unknownKey = Object.keys(value).find((key) => !allowed.includes(key));
  if (unknownKey !== undefined) {
    throw createSafeValidationError(label + " için desteklenmeyen alan: " + unknownKey + ".");
  }
}

function requireIdentifier(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
}

function requireMaterialId(value: unknown, label: string): string {
  if (
    typeof value !== "string" ||
    value.trim() !== value ||
    !MATERIAL_ID_PATTERN.test(value)
  ) {
    throw createSafeValidationError(label + " geçerli bir katalog malzeme kimliği olmalıdır.");
  }
  return value;
}

function requirePositiveMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }
  return value;
}

function requirePositiveCount(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw createSafeValidationError(label + " pozitif güvenli bir tam sayı olmalıdır.");
  }
  return value;
}

function normalizeMaterialCatalog(value: unknown): DrawerPanelMaterialCatalogEntry[] {
  const rawEntries = denseDataArray(
    value,
    "Çekmece panel malzeme kataloğu",
    "Çekmece panel malzeme kataloğu bir liste olmalıdır."
  );

  const seenIds = new Set<string>();
  return rawEntries.map((entry, index) => {
    const material = requireRecord(entry, "Panel malzeme kataloğunun " + (index + 1) + ". kaydı");
    requireOnlyKeys(
      material,
      ["id", "name", "category", "decor", "thicknessesMm", "unit"],
      "Panel malzeme kataloğu kaydı"
    );

    const id = requireMaterialId(material.id, "Panel malzeme kataloğu kimliği");
    if (seenIds.has(id)) {
      throw createSafeValidationError("Yinelenen panel malzeme kimliği: " + id + ".");
    }
    seenIds.add(id);

    if (typeof material.name !== "string" || material.name.trim() === "") {
      throw createSafeValidationError(id + " panel malzemesinin adı boş olamaz.");
    }
    if (material.category !== "panel" || material.unit !== "mm") {
      throw createSafeValidationError(id + " yalnızca mm birimli panel malzemesi olabilir.");
    }
    const rawThicknesses = denseDataArray(
      material.thicknessesMm,
      id + " panel kalınlıkları",
      id + " için en az bir panel kalınlığı tanımlanmalıdır."
    );
    if (rawThicknesses.length === 0) {
      throw createSafeValidationError(id + " için en az bir panel kalınlığı tanımlanmalıdır.");
    }

    const seenThicknesses = new Set<number>();
    const thicknessesMm = rawThicknesses.map((thickness) => {
      const normalizedThickness = requirePositiveMm(thickness, id + " panel kalınlığı");
      if (seenThicknesses.has(normalizedThickness)) {
        throw createSafeValidationError(id + " için yinelenen panel kalınlığı bulundu.");
      }
      seenThicknesses.add(normalizedThickness);
      return normalizedThickness;
    });

    let decor: string | undefined;
    if (material.decor !== undefined) {
      if (typeof material.decor !== "string") {
        throw createSafeValidationError(id + " dekor etiketi metin olmalıdır.");
      }
      if (material.decor.trim() !== "") decor = material.decor.trim();
    }

    return {
      id,
      name: material.name.trim(),
      category: "panel",
      ...(decor === undefined ? {} : { decor }),
      thicknessesMm,
      unit: "mm"
    };
  });
}

function validateEdgeBanding(value: unknown): DrawerEdgeBanding {
  const source = requireRecord(value, "Çekmece panel grubu kenar bantlama ayarları");
  for (const key of Object.keys(source)) {
    if (!(DRAWER_PANEL_GROUPS as readonly string[]).includes(key)) {
      throw createSafeValidationError("Desteklenmeyen çekmece panel grubu: " + key + ".");
    }
  }

  const result = {} as Record<DrawerPanelGroup, DrawerEdgeBandingEdges>;
  for (const group of DRAWER_PANEL_GROUPS) {
    const edges = requireRecord(source[group], group + " kenar bantlama ayarları");
    requireOnlyKeys(edges, EDGE_KEYS, group + " kenar bantlama ayarları");
    const normalized = {} as DrawerEdgeBandingEdges;
    for (const edge of EDGE_KEYS) {
      if (typeof edges[edge] !== "boolean") {
        throw createSafeValidationError(group + " grubunun " + edge + " kenar bantlama değeri boolean olmalıdır.");
      }
      normalized[edge] = edges[edge] as boolean;
    }
    result[group] = normalized;
  }
  return result;
}

function validateGrainDirections(value: unknown): DrawerGrainDirections {
  const source = requireRecord(value, "Çekmece panel grubu damar yönleri");
  for (const key of Object.keys(source)) {
    if (!(DRAWER_PANEL_GROUPS as readonly string[]).includes(key)) {
      throw createSafeValidationError("Desteklenmeyen damar yönü panel grubu: " + key + ".");
    }
  }

  const result = {} as Record<DrawerPanelGroup, DrawerGrainDirection>;
  for (const group of DRAWER_PANEL_GROUPS) {
    const direction = source[group];
    if (!(GRAIN_DIRECTIONS as readonly unknown[]).includes(direction)) {
      throw createSafeValidationError(group + " panel grubu damar yönü geçersiz.");
    }
    result[group] = direction as DrawerGrainDirection;
  }
  return result;
}

function validatePanelMaterialIds(value: unknown): Partial<Record<DrawerPanelGroup, string>> {
  if (value === undefined) return {};
  const source = requireRecord(value, "Çekmece panel malzeme atamaları");
  const result: Partial<Record<DrawerPanelGroup, string>> = {};

  for (const [group, materialId] of Object.entries(source)) {
    if (!(DRAWER_PANEL_GROUPS as readonly string[]).includes(group)) {
      throw createSafeValidationError("Desteklenmeyen çekmece panel malzeme grubu: " + group + ".");
    }
    result[group as DrawerPanelGroup] = requireMaterialId(
      materialId,
      group + " panel grubu malzeme kimliği"
    );
  }
  return result;
}

/** Validates the versioned request without inventing dimensions or catalogue entries. */
export function validateDrawerBoxConstructionRequest(
  value: unknown
): DrawerBoxConstructionRequest {
  try {
    return validateDrawerBoxConstructionRequestInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Çekmece kutusu konstrüksiyon isteği güvenli biçimde incelenemedi.");
  }
}

function validateDrawerBoxConstructionRequestInternal(
  value: unknown
): DrawerBoxConstructionRequest {
  const root = requireRecord(value, "Çekmece kutusu konstrüksiyon isteği");
  requireOnlyKeys(root, ["schemaVersion", "furniture", "drawerGroup", "spec", "materials"],
    "Çekmece kutusu konstrüksiyon isteği");
  if (root.schemaVersion !== 1) {
    throw createSafeValidationError("Desteklenmeyen çekmece kutusu konstrüksiyon şema sürümü.");
  }

  const furniture = requireRecord(root.furniture, "Mobilya kimliği");
  requireOnlyKeys(furniture, ["id"], "Mobilya");
  const drawerGroup = requireRecord(root.drawerGroup, "Çekmece grubu kimliği");
  requireOnlyKeys(drawerGroup, ["id"], "Çekmece grubu");
  const spec = requireRecord(root.spec, "Çekmece kutusu ölçüleri");
  requireOnlyKeys(
    spec,
    [
      "outerWidth", "sideHeight", "outerDepth", "sideThickness",
      "frontBackThickness", "bottomThickness", "visibleFrontWidth",
      "visibleFrontHeight", "visibleFrontThickness", "quantity", "material",
      "materialId", "panelMaterialIds", "bottomFit", "edgeBanding", "grainDirection"
    ],
    "Çekmece kutusu ölçüleri"
  );

  const normalizedMaterials = normalizeMaterialCatalog(root.materials);
  const materialById = new Map(normalizedMaterials.map((material) => [material.id, material]));
  const materialId = spec.materialId === undefined
    ? undefined
    : requireMaterialId(spec.materialId, "Varsayılan çekmece malzeme kimliği");
  const panelMaterialIds = validatePanelMaterialIds(spec.panelMaterialIds);

  if (materialId !== undefined && !materialById.has(materialId)) {
    throw createSafeValidationError("Çekmece grubu malzeme kimliği " + materialId + " katalogda bulunamadı.");
  }

  const thicknessByGroup: Record<DrawerPanelGroup, number> = {
    sidePanels: requirePositiveMm(spec.sideThickness, "Çekmece yan panel kalınlığı"),
    frontBackPanels: requirePositiveMm(spec.frontBackThickness, "Çekmece ön/arka panel kalınlığı"),
    bottomPanel: requirePositiveMm(spec.bottomThickness, "Çekmece taban kalınlığı"),
    visibleFrontPanel: requirePositiveMm(spec.visibleFrontThickness, "Çekmece ön panel kalınlığı")
  };

  for (const group of DRAWER_PANEL_GROUPS) {
    const selectedMaterialId = panelMaterialIds[group] ?? materialId;
    if (selectedMaterialId === undefined) continue;
    const selectedMaterial = materialById.get(selectedMaterialId);
    if (!selectedMaterial) {
      throw createSafeValidationError(group + " panel grubu için " + selectedMaterialId +
        " malzeme kimliği katalogda bulunamadı.");
    }
    if (!selectedMaterial.thicknessesMm.includes(thicknessByGroup[group])) {
      throw createSafeValidationError(selectedMaterial.name + " için " + thicknessByGroup[group] +
        " mm kalınlık katalogda tanımlı değil.");
    }
  }

  if (spec.bottomFit !== "between-sides-and-front-back") {
    throw createSafeValidationError("Desteklenmeyen çekmece taban konstrüksiyonu.");
  }

  const quantity = requirePositiveCount(spec.quantity, "Çekmece adedi");
  if (!Number.isSafeInteger(quantity * 2)) {
    throw createSafeValidationError("Çekmece parça adedi güvenli sayı sınırını aşıyor.");
  }

  if (typeof spec.material !== "string" || spec.material.trim() === "") {
    throw createSafeValidationError("Çekmece malzemesi belirtilmelidir.");
  }

  const normalizedSpec: DrawerBoxConstructionSpec = {
    outerWidth: requirePositiveMm(spec.outerWidth, "Çekmece kutusu dış genişliği"),
    sideHeight: requirePositiveMm(spec.sideHeight, "Çekmece yan panel yüksekliği"),
    outerDepth: requirePositiveMm(spec.outerDepth, "Çekmece kutusu dış derinliği"),
    sideThickness: thicknessByGroup.sidePanels,
    frontBackThickness: thicknessByGroup.frontBackPanels,
    bottomThickness: requirePositiveMm(spec.bottomThickness, "Çekmece taban kalınlığı"),
    visibleFrontWidth: requirePositiveMm(spec.visibleFrontWidth, "Çekmece ön panel genişliği"),
    visibleFrontHeight: requirePositiveMm(spec.visibleFrontHeight, "Çekmece ön panel yüksekliği"),
    visibleFrontThickness: thicknessByGroup.visibleFrontPanel,
    quantity,
    material: spec.material.trim(),
    ...(materialId === undefined ? {} : { materialId }),
    ...(Object.keys(panelMaterialIds).length === 0 ? {} : { panelMaterialIds }),
    bottomFit: "between-sides-and-front-back",
    edgeBanding: validateEdgeBanding(spec.edgeBanding),
    grainDirection: validateGrainDirections(spec.grainDirection)
  };

  return {
    schemaVersion: 1,
    furniture: { id: requireIdentifier(furniture.id, "Mobilya kimliği") },
    drawerGroup: { id: requireIdentifier(drawerGroup.id, "Çekmece grubu kimliği") },
    spec: normalizedSpec,
    materials: normalizedMaterials
  };
}

function roundMm(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }
  const rounded = Math.round(value * 10) / 10;
  if (!Number.isFinite(rounded) || rounded <= 0) {
    throw createSafeValidationError(label + " 0.1 mm hassasiyetinde pozitif kalmalıdır.");
  }
  return rounded;
}

/**
 * Calculates the four grouped drawer-box panel rows. The visible front remains
 * independent from the box opening; no slide, reveal or hardware geometry is
 * inferred. All output dimensions are mm and quantities are piece counts.
 */
export function calculateDrawerBoxConstruction(value: unknown): DrawerBoxConstructionResult {
  try {
    return calculateDrawerBoxConstructionInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Çekmece kutusu konstrüksiyonu güvenli biçimde incelenemedi.");
  }
}

function calculateDrawerBoxConstructionInternal(value: unknown): DrawerBoxConstructionResult {
  const request = validateDrawerBoxConstructionRequestInternal(value);
  const { furniture, drawerGroup, spec, materials } = request;
  const innerWidthMm = roundMm(
    spec.outerWidth - spec.sideThickness * 2,
    "Çekmece iç genişliği"
  );
  const bottomLengthMm = roundMm(
    spec.outerDepth - spec.frontBackThickness * 2,
    "Çekmece taban uzunluğu"
  );
  const materialById = new Map(materials.map((material) => [material.id, material]));

  function createPart(
    suffix: string,
    name: string,
    width: number,
    length: number,
    thickness: number,
    quantity: number,
    group: DrawerPanelGroup
  ): DrawerBoxConstructionPart {
    const selectedMaterialId = spec.panelMaterialIds?.[group] ?? spec.materialId;
    const selectedMaterial = selectedMaterialId === undefined
      ? undefined
      : materialById.get(selectedMaterialId);

    return {
      id: furniture.id + "-" + drawerGroup.id + "-" + suffix,
      furnitureId: furniture.id,
      drawerGroupId: drawerGroup.id,
      name,
      width: roundMm(width, name + " genişliği"),
      length: roundMm(length, name + " uzunluğu"),
      thickness: roundMm(thickness, name + " kalınlığı"),
      quantity,
      material: selectedMaterial?.name ?? spec.material,
      ...(selectedMaterialId === undefined ? {} : { materialId: selectedMaterialId }),
      edgeBanding: { ...spec.edgeBanding[group] },
      grainDirection: spec.grainDirection[group]
    };
  }

  return {
    schemaVersion: 1,
    innerWidthMm,
    bottomLengthMm,
    parts: [
      createPart(
        "side-panels",
        "Çekmece Yan Paneli",
        spec.sideHeight,
        spec.outerDepth,
        spec.sideThickness,
        spec.quantity * 2,
        "sidePanels"
      ),
      createPart(
        "front-back-panels",
        "Çekmece Ön/Arka Paneli",
        innerWidthMm,
        spec.sideHeight,
        spec.frontBackThickness,
        spec.quantity * 2,
        "frontBackPanels"
      ),
      createPart(
        "bottom-panel",
        "Çekmece Tabanı",
        innerWidthMm,
        bottomLengthMm,
        spec.bottomThickness,
        spec.quantity,
        "bottomPanel"
      ),
      createPart(
        "visible-front-panel",
        "Çekmece Ön Paneli",
        spec.visibleFrontWidth,
        spec.visibleFrontHeight,
        spec.visibleFrontThickness,
        spec.quantity,
        "visibleFrontPanel"
      )
    ]
  };
}
