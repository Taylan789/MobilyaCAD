import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";
import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";
import type {
  ProjectQuoteRevisionSourceMapProvenance,
  ProjectQuoteRevisionSourceMapProvenanceChangedField,
  ProjectQuoteRevisionSourceMapProvenanceComparison,
  ProjectQuoteRevisionSourceMapStockSheetGroupProvenance,
  ProjectQuoteRevisionSourceMapStockSheetGroupChangedField,
  ProjectQuoteRevisionSourceMapStockSheetGroupProvenanceComparison,
  ProjectQuoteRevisionStockSheetManifestComparison
} from "./projectQuoteRevision.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export const PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE = "mobilyacad-quote-source-map-comparison" as const;
export const PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_SCHEMA_VERSION = 1 as const;
export const PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES = 1_048_576;
export const PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_MAX_CHANGES = 2_000;

export interface ProjectQuoteRevisionSourceMapComparisonFile {
  fileType: typeof PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE;
  schemaVersion: typeof PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_SCHEMA_VERSION;
  comparison: ProjectQuoteRevisionSourceMapProvenanceComparison;
}
export interface ProjectQuoteRevisionSourceMapComparisonFileSerializationResult {
  status: "ready" | "blocked";
  json: string | null;
  diagnostics: readonly string[];
}
export interface ProjectQuoteRevisionSourceMapComparisonFileParseResult {
  status: "ready" | "blocked";
  file: ProjectQuoteRevisionSourceMapComparisonFile | null;
  comparison: ProjectQuoteRevisionSourceMapProvenanceComparison | null;
  diagnostics: readonly string[];
}

type R = Record<string, unknown>;
type Budget = { nodes: number };
const ids = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const sourceTypes = new Set(["production-consumption", "labor-operation", "quote-adjustment"]);
const directions = new Set(["top", "bottom", "left", "right"]);
const MAX_JSON_VALUE_DEPTH = 64;
const provenanceOrder: readonly ProjectQuoteRevisionSourceMapProvenanceChangedField[] = [
  "sourceType", "sourceId", "sourceReference", "tariffId", "sourcePartIds",
  "resourceType", "resourceId", "resourceUnit", "edgeDirection", "rollCount",
  "rollLengthMm", "purchasedLengthMm", "furnitureIds", "planSourceReference",
  "priceSourceReference", "hardwareId", "hardwareUnit", "hardwareFurnitureIds",
  "hardwareSourceReferences"
];

function isRecord(value: unknown): value is R {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function copyJson(value: unknown, budget: Budget = { nodes: 0 }, depth = 0): unknown {
  if (depth > MAX_JSON_VALUE_DEPTH || ++budget.nodes > 50_000) throw createSafeValidationError("JSON veri derinlik veya kaynak sınırını aşıyor.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw createSafeValidationError("JSON sayıları sonlu olmalıdır.");
    return value;
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) throw createSafeValidationError("Listeler standart diziler olmalıdır.");
    const ld = Object.getOwnPropertyDescriptor(value, "length");
    const length = ld && "value" in ld ? ld.value : -1;
    if (!Number.isSafeInteger(length) || length < 0 || length > 10_000) throw createSafeValidationError("Liste 10.000 kaydı aşamaz.");
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) throw createSafeValidationError("Listeler yoğun ve ek özelliksiz olmalıdır.");
    for (const key of keys) if (key !== "length" &&
      (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length)) {
      throw createSafeValidationError("Liste yalnızca sıralı indeks içerebilir.");
    }
    const result: unknown[] = [];
    for (let i = 0; i < length; i += 1) {
      const d = Object.getOwnPropertyDescriptor(value, String(i));
      if (!d || !d.enumerable || !("value" in d)) throw createSafeValidationError("Liste elemanları own data property olmalıdır.");
      result.push(copyJson(d.value, budget, depth + 1));
    }
    return result;
  }
  if (typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw createSafeValidationError("Nesneler düz JSON nesnesi olmalıdır.");
    const result = Object.create(null) as R;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") throw createSafeValidationError("JSON nesnesi sembol anahtarı içeremez.");
      const d = Object.getOwnPropertyDescriptor(value, key);
      if (!d || !d.enumerable || !("value" in d)) throw createSafeValidationError("Nesne alanları own data property olmalıdır.");
      Object.defineProperty(result, key, { value: copyJson(d.value, budget, depth + 1), enumerable: true, configurable: true, writable: true });
    }
    return result;
  }
  throw createSafeValidationError("Yalnızca JSON veri türleri desteklenir.");
}
function record(value: unknown, label: string): R {
  if (!isRecord(value)) throw createSafeValidationError(label + " nesne olmalıdır.");
  return value;
}
function keys(value: R, allowed: readonly string[], required: readonly string[], label: string): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw createSafeValidationError(label + " bilinmeyen alan içeriyor: " + key);
  for (const key of required) if (!Object.prototype.hasOwnProperty.call(value, key)) throw createSafeValidationError(label + " alanı eksik: " + key);
}
function text(value: unknown, label: string, max = 512): string {
  if (typeof value !== "string" || !value || value.trim() !== value || value.length > max) throw createSafeValidationError(label + " geçersiz metin.");
  return value;
}
function id(value: unknown, label: string): string {
  const result = text(value, label, 128);
  if (!ids.test(result)) throw createSafeValidationError(label + " geçersiz kimlik.");
  return result;
}
function integer(value: unknown, label: string, min = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min) throw createSafeValidationError(label + " güvenli tam sayı olmalıdır.");
  return value;
}
function positive(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) throw createSafeValidationError(label + " pozitif ve sonlu olmalıdır.");
  return value;
}
function strings(value: unknown, label: string, identifiers = true): string[] {
  if (!Array.isArray(value) || value.length > 10_000) throw createSafeValidationError(label + " listesi geçersiz.");
  return value.map((v,i)=>identifiers?id(v,label+" "+(i+1)):text(v,label+" "+(i+1)));
}
function validateProvenance(value: unknown): ProjectQuoteRevisionSourceMapProvenance {
  const v=record(value,"Kaynak snapshot");
  const allowed=["sourceType","sourceId","sourceReference","tariffId","sourcePartIds","resourceType","resourceId","resourceUnit","edgeDirection","rollCount","rollLengthMm","purchasedLengthMm","furnitureIds","planSourceReference","priceSourceReference","hardwareId","hardwareUnit","hardwareFurnitureIds","hardwareSourceReferences"];
  keys(v,allowed,["sourceType","sourceId"],"Kaynak snapshot");
  if(typeof v.sourceType!=="string"||!sourceTypes.has(v.sourceType))throw createSafeValidationError("Kaynak türü desteklenmiyor.");
  const r:ProjectQuoteRevisionSourceMapProvenance={sourceType:v.sourceType as ProjectQuoteRevisionSourceMapProvenance["sourceType"],sourceId:id(v.sourceId,"Kaynak kimliği")};
  if(v.sourceReference!==undefined)r.sourceReference=text(v.sourceReference,"Kaynak referansı");
  if(v.tariffId!==undefined)r.tariffId=id(v.tariffId,"Tarife kimliği");
  if(v.sourcePartIds!==undefined)r.sourcePartIds=strings(v.sourcePartIds,"Part kimliği");
  if(v.resourceType!==undefined){if(v.resourceType!=="material"&&v.resourceType!=="edge-banding")throw createSafeValidationError("Kaynak kaynak türü desteklenmiyor.");r.resourceType=v.resourceType;}
  if(v.resourceId!==undefined)r.resourceId=id(v.resourceId,"Katalog kimliği");
  if(v.resourceUnit!==undefined)r.resourceUnit=text(v.resourceUnit,"Kaynak birimi",32);
  if(v.edgeDirection!==undefined){if(typeof v.edgeDirection!=="string"||!directions.has(v.edgeDirection))throw createSafeValidationError("Kenar yönü desteklenmiyor.");r.edgeDirection=v.edgeDirection as ProjectQuoteRevisionSourceMapProvenance["edgeDirection"];}
  if(v.rollCount!==undefined)r.rollCount=integer(v.rollCount,"Rulo adedi",1);
  if(v.rollLengthMm!==undefined)r.rollLengthMm=positive(v.rollLengthMm,"Rulo uzunluğu");
  if(v.purchasedLengthMm!==undefined)r.purchasedLengthMm=positive(v.purchasedLengthMm,"Satın alınan uzunluk");
  if(v.furnitureIds!==undefined)r.furnitureIds=strings(v.furnitureIds,"Mobilya kimliği");
  if(v.planSourceReference!==undefined)r.planSourceReference=text(v.planSourceReference,"Plan referansı");
  if(v.priceSourceReference!==undefined)r.priceSourceReference=text(v.priceSourceReference,"Fiyat referansı");
  if(v.hardwareId!==undefined)r.hardwareId=id(v.hardwareId,"Donanım kimliği");
  if(v.hardwareUnit!==undefined)r.hardwareUnit=text(v.hardwareUnit,"Donanım birimi",32);
  if(v.hardwareFurnitureIds!==undefined)r.hardwareFurnitureIds=strings(v.hardwareFurnitureIds,"Donanım mobilya kimliği");
  if(v.hardwareSourceReferences!==undefined)r.hardwareSourceReferences=strings(v.hardwareSourceReferences,"Donanım kaynak referansı",false);
  return r;
}
function validateCoverage(value: unknown): ProjectQuoteRevisionStockSheetManifestComparison["from"] {
  const v=record(value,"Manifest kapsamı");
  keys(v,["basis","materialCostBasisSchemaVersion","manifestVersion","partCount"],["basis","materialCostBasisSchemaVersion","manifestVersion","partCount"],"Manifest kapsamı");
  if(v.basis!==null&&v.basis!=="net-consumption"&&v.basis!=="stock-sheet-purchase")throw createSafeValidationError("Maliyet temeli desteklenmiyor.");
  if(v.materialCostBasisSchemaVersion!==null&&v.materialCostBasisSchemaVersion!==1&&v.materialCostBasisSchemaVersion!==2&&v.materialCostBasisSchemaVersion!==3)throw createSafeValidationError("Maliyet temeli sürümü desteklenmiyor.");
  if(v.manifestVersion!==null&&v.manifestVersion!==2)throw createSafeValidationError("Manifest sürümü desteklenmiyor.");
  const partCount=v.partCount===null?null:integer(v.partCount,"Manifest Part adedi");
  if((v.manifestVersion===2)!==(partCount!==null))throw createSafeValidationError("Manifest Part adedi v2 kapsamıyla uyuşmuyor.");
  return {basis:v.basis as "net-consumption"|"stock-sheet-purchase"|null,materialCostBasisSchemaVersion:v.materialCostBasisSchemaVersion as 1|2|3|null,manifestVersion:v.manifestVersion as 2|null,partCount};
}
function validateManifest(value: unknown): ProjectQuoteRevisionStockSheetManifestComparison {
  const v=record(value,"Manifest karşılaştırması");
  keys(v,["schemaVersion","from","to","status","counts","changes"],["schemaVersion","from","to","status","counts","changes"],"Manifest karşılaştırması");
  if(v.schemaVersion!==1||typeof v.status!=="string")throw createSafeValidationError("Manifest karşılaştırma sürümü/durumu geçersiz.");
  const from=validateCoverage(v.from),to=validateCoverage(v.to);
  const expected=from.manifestVersion===2?(to.manifestVersion===2?"comparable":"to-unavailable"):(to.manifestVersion===2?"from-unavailable":"both-unavailable");
  if(v.status!==expected)throw createSafeValidationError("Manifest karşılaştırma durumu kapsamla uyuşmuyor.");
  if(expected!=="comparable"){if(v.counts!==null||v.changes!==null)throw createSafeValidationError("Eksik manifest kapsamından Part farkı üretilemez.");return {schemaVersion:1,from,to,status:expected,counts:null,changes:null};}
  const c=record(v.counts,"Manifest sayaçları");
  keys(c,["fromPartCount","toPartCount","addedPartCount","removedPartCount","unchangedPartCount"],["fromPartCount","toPartCount","addedPartCount","removedPartCount","unchangedPartCount"],"Manifest sayaçları");
  const counts={fromPartCount:integer(c.fromPartCount,"Başlangıç Part adedi"),toPartCount:integer(c.toPartCount,"Hedef Part adedi"),addedPartCount:integer(c.addedPartCount,"Eklenen Part adedi"),removedPartCount:integer(c.removedPartCount,"Kaldırılan Part adedi"),unchangedPartCount:integer(c.unchangedPartCount,"Değişmeyen Part adedi")};
  if(counts.fromPartCount!==from.partCount||counts.toPartCount!==to.partCount||counts.fromPartCount!==counts.removedPartCount+counts.unchangedPartCount||counts.toPartCount!==counts.addedPartCount+counts.unchangedPartCount)throw createSafeValidationError("Manifest Part sayaçları uzlaşmıyor.");
  if(!Array.isArray(v.changes)||v.changes.length>PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_MAX_CHANGES)throw createSafeValidationError("Manifest fark listesi sınırı aşıyor.");
  const changes=v.changes.map((entry,i)=>{const x=record(entry,"Manifest farkı "+(i+1));keys(x,["type","partId"],["type","partId"],"Manifest farkı");if(x.type!=="added"&&x.type!=="removed")throw createSafeValidationError("Manifest fark türü geçersiz.");return {type:x.type as "added"|"removed",partId:id(x.partId,"Part kimliği")};});
  if(changes.some((x,i)=>i>0&&changes[i-1].partId>=x.partId)||changes.filter(x=>x.type==="added").length!==counts.addedPartCount||changes.filter(x=>x.type==="removed").length!==counts.removedPartCount||changes.length!==counts.addedPartCount+counts.removedPartCount)throw createSafeValidationError("Manifest farkları sıralı ve sayaçlarla tutarlı olmalıdır.");
  return {schemaVersion:1,from,to,status:"comparable",counts,changes};
}
function validateGroupSnapshot(value: unknown): ProjectQuoteRevisionSourceMapStockSheetGroupProvenance {
  const v=record(value,"Levha grubu snapshot");
  keys(v,["groupId","materialId","thicknessMm","sourcePartIds","sourceReference"],["groupId","materialId","thicknessMm","sourcePartIds"],"Levha grubu snapshot");
  const materialId=text(v.materialId,"Malzeme kimliği",240);
  const thicknessMm=positive(v.thicknessMm,"Kalınlık");
  const thicknessTicks=Math.round(thicknessMm*10);
  if(!Number.isSafeInteger(thicknessTicks)||Math.abs(thicknessTicks/10-thicknessMm)>1e-8)throw createSafeValidationError("Levha grubu kalınlığı en fazla 0.1 mm hassasiyetinde olmalıdır.");
  const groupId=text(v.groupId,"Grup kimliği",512);
  if(groupId!==JSON.stringify([materialId,thicknessTicks]))throw createSafeValidationError("Levha grubu kimliği malzeme ve normalize mm kalınlığıyla uyuşmuyor.");
  const r:ProjectQuoteRevisionSourceMapStockSheetGroupProvenance={groupId,materialId,thicknessMm,sourcePartIds:strings(v.sourcePartIds,"Grup Part kimliği")};
  if(v.sourceReference!==undefined)r.sourceReference=text(v.sourceReference,"Levha fiyat referansı");
  return r;
}
function validateGroupComparison(value: unknown): ProjectQuoteRevisionSourceMapStockSheetGroupProvenanceComparison {
  const v=record(value,"Levha grubu provenance karşılaştırması");
  const version=v.schemaVersion;
  if(version!==undefined&&version!==1&&version!==2&&version!==3)throw createSafeValidationError("Levha grubu provenance sürümü desteklenmiyor.");
  const version2=version===2||version===3;
  const version3=version===3;
  const comparisonKeys=version===undefined?["counts","changes"]:version3?["schemaVersion","counts","changes","unchangedGroups"]:["schemaVersion","counts","changes"];
  keys(v,comparisonKeys,comparisonKeys,"Levha grubu provenance karşılaştırması");
  const c=record(v.counts,"Levha grubu sayaçları");
  const baseCountKeys=["addedGroupCount","removedGroupCount","changedGroupCount","unchangedGroupCount"];
  const countKeys=version2?["fromGroupCount","toGroupCount",...baseCountKeys]:baseCountKeys;
  keys(c,countKeys,countKeys,"Levha grubu sayaçları");
  const baseCounts={
    addedGroupCount:integer(c.addedGroupCount,"Eklenen grup"),
    removedGroupCount:integer(c.removedGroupCount,"Kaldırılan grup"),
    changedGroupCount:integer(c.changedGroupCount,"Değişen grup"),
    unchangedGroupCount:integer(c.unchangedGroupCount,"Değişmeyen grup")
  };
  if(!Array.isArray(v.changes)||v.changes.length>PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_MAX_CHANGES)throw createSafeValidationError("Levha grubu fark listesi sınırı aşıyor.");
  const changes=v.changes.map((entry,i)=>{
    const x=record(entry,"Levha grubu farkı "+(i+1));
    keys(x,["type","groupId","from","to","changedFields"],["type","groupId","from","to","changedFields"],"Levha grubu farkı");
    if(x.type!=="added"&&x.type!=="removed"&&x.type!=="changed")throw createSafeValidationError("Levha grubu fark türü geçersiz.");
    const groupId=text(x.groupId,"Grup kimliği",512),from=x.from===null?null:validateGroupSnapshot(x.from),to=x.to===null?null:validateGroupSnapshot(x.to);
    if((from&&from.groupId!==groupId)||(to&&to.groupId!==groupId)||!Array.isArray(x.changedFields))throw createSafeValidationError("Levha grubu snapshot kimliği/fark alanı geçersiz.");
    const changedFields=x.changedFields.map(f=>{if(f!=="sourcePartIds"&&f!=="sourceReference")throw createSafeValidationError("Grup changedFields anahtarı geçersiz.");return f as ProjectQuoteRevisionSourceMapStockSheetGroupChangedField;});
    if(new Set(changedFields).size!==changedFields.length)throw createSafeValidationError("Grup changedFields yinelenemez.");
    if(x.type==="added"){if(from!==null||to===null||changedFields.length)throw createSafeValidationError("Eklenen grup yalnızca hedefte bulunmalıdır.");}
    else if(x.type==="removed"){if(from===null||to!==null||changedFields.length)throw createSafeValidationError("Kaldırılan grup yalnızca başlangıçta bulunmalıdır.");}
    else {
      if(from===null||to===null)throw createSafeValidationError("Değişen grup iki snapshot içermelidir.");
      const expected:ProjectQuoteRevisionSourceMapStockSheetGroupChangedField[]=[];
      if(JSON.stringify(from.sourcePartIds)!==JSON.stringify(to.sourcePartIds))expected.push("sourcePartIds");
      if((from.sourceReference??null)!==(to.sourceReference??null))expected.push("sourceReference");
      if(!expected.length||JSON.stringify(changedFields)!==JSON.stringify(expected))throw createSafeValidationError("Grup changedFields snapshot farkıyla uyuşmuyor.");
    }
    return {type:x.type as "added"|"removed"|"changed",groupId,from,to,changedFields};
  });
  if(changes.some((x,i)=>i>0&&changes[i-1].groupId>=x.groupId)||changes.filter(x=>x.type==="added").length!==baseCounts.addedGroupCount||changes.filter(x=>x.type==="removed").length!==baseCounts.removedGroupCount||changes.filter(x=>x.type==="changed").length!==baseCounts.changedGroupCount||changes.length!==baseCounts.addedGroupCount+baseCounts.removedGroupCount+baseCounts.changedGroupCount)throw createSafeValidationError("Levha grubu farkları sıralı ve sayaçlarla tutarlı olmalıdır.");

  let unchangedGroups: ProjectQuoteRevisionSourceMapStockSheetGroupProvenance[] | undefined;
  if(version3){
    if(!Array.isArray(v.unchangedGroups)||v.unchangedGroups.length>10_000)throw createSafeValidationError("Değişmeyen levha grubu snapshot listesi geçersiz.");
    unchangedGroups=v.unchangedGroups.map(validateGroupSnapshot);
    if(unchangedGroups.some((group,index)=>index>0&&unchangedGroups![index-1].groupId>=group.groupId))throw createSafeValidationError("Değişmeyen levha grupları benzersiz ve sıralı olmalıdır.");
    const changedGroupIds=new Set(changes.map(change=>change.groupId));
    if(unchangedGroups.some(group=>changedGroupIds.has(group.groupId)))throw createSafeValidationError("Bir levha grubu hem değişen hem değişmeyen olarak bildirilemez.");
    if(unchangedGroups.length!==baseCounts.unchangedGroupCount)throw createSafeValidationError("Değişmeyen levha grubu snapshot adedi sayaçla uyuşmuyor.");
  }

  if(version2){
    const counts={
      fromGroupCount:integer(c.fromGroupCount,"Başlangıç grup adedi"),
      toGroupCount:integer(c.toGroupCount,"Hedef grup adedi"),
      ...baseCounts
    };
    if(counts.fromGroupCount!==counts.removedGroupCount+counts.changedGroupCount+counts.unchangedGroupCount||counts.toGroupCount!==counts.addedGroupCount+counts.changedGroupCount+counts.unchangedGroupCount)throw createSafeValidationError("Levha grubu toplam sayıları ile grup fark sayaçları uzlaşmıyor.");
    if(version3)return {schemaVersion:3,counts,changes,unchangedGroups:unchangedGroups??[]};
    return {schemaVersion:2,counts,changes};
  }
  return {counts:baseCounts,changes};
}
function validateGroupManifestConsistency(
  manifest: ProjectQuoteRevisionStockSheetManifestComparison,
  groupComparison: ReturnType<typeof validateGroupComparison> | undefined
): void {
  if (groupComparison === undefined) return;

  const collectMembership = (side: "from" | "to"): Map<string, string> => {
    const membership = new Map<string, string>();
    const addSnapshot = (groupId: string, snapshot: ProjectQuoteRevisionSourceMapStockSheetGroupProvenance | null): void => {
      if (snapshot === null) return;
      for (const partId of snapshot.sourcePartIds) {
        if (membership.has(partId)) {
          throw createSafeValidationError("Aynı Part kimliği bir revizyonda birden fazla stok levha grubuna atanamaz.");
        }
        membership.set(partId, groupId);
      }
    };
    for (const change of groupComparison.changes) {
      addSnapshot(change.groupId, side === "from" ? change.from : change.to);
    }
    // Nested v3 includes unchanged groups, so membership is complete on both sides.
    if ("unchangedGroups" in groupComparison) {
      for (const group of groupComparison.unchangedGroups) addSnapshot(group.groupId, group);
    }
    return membership;
  };

  const fromMembership = collectMembership("from");
  const toMembership = collectMembership("to");

  // Legacy and net-consumption comparisons intentionally do not infer stock-sheet Part deltas.
  if (
    manifest.status !== "comparable" ||
    manifest.from.basis !== "stock-sheet-purchase" ||
    manifest.to.basis !== "stock-sheet-purchase"
  ) return;

  const manifestCounts = manifest.counts;
  if (manifestCounts === null) throw createSafeValidationError("Karşılaştırılabilir manifest Part sayaçları eksik.");
  if ("unchangedGroups" in groupComparison &&
      (fromMembership.size !== manifestCounts.fromPartCount || toMembership.size !== manifestCounts.toPartCount)) {
    throw createSafeValidationError("Tam stok levha grubu Part kapsamı manifest Part adetleriyle uzlaşmıyor.");
  }

  const expectedChanges: { type: "added" | "removed"; partId: string }[] = [];
  const partIds = [...new Set([...fromMembership.keys(), ...toMembership.keys()])].sort();
  for (const partId of partIds) {
    const fromGroupId = fromMembership.get(partId);
    const toGroupId = toMembership.get(partId);
    if (fromGroupId === undefined && toGroupId !== undefined) {
      expectedChanges.push({ type: "added", partId });
    } else if (fromGroupId !== undefined && toGroupId === undefined) {
      expectedChanges.push({ type: "removed", partId });
    }
    // A Part present on both sides may move between material/thickness groups.
    // That is a group-provenance change, not an aggregate manifest add/remove.
  }

  if (JSON.stringify(manifest.changes ?? []) !== JSON.stringify(expectedChanges)) {
    throw createSafeValidationError("Stok levha grubu Part üyeliği ile aggregate manifest ekleme/kaldırma farkları uzlaşmıyor.");
  }
}
function validateComparison(value: unknown): ProjectQuoteRevisionSourceMapProvenanceComparison {
  const v=record(value,"Kaynak eşleme karşılaştırması");
  const required=["schemaVersion","projectId","fromRevisionId","fromRevisionNumber","toRevisionId","toRevisionNumber","fromSourceIntegrityVersion","toSourceIntegrityVersion","stockSheetManifestComparison","fromLineCount","toLineCount","counts","changes"];
  keys(v,[...required,"stockSheetGroupProvenanceComparison"],required,"Kaynak eşleme karşılaştırması");
  if(v.schemaVersion!==1)throw createSafeValidationError("Kaynak eşleme karşılaştırma sürümü desteklenmiyor.");
  const projectId=id(v.projectId,"Proje kimliği"),fromRevisionId=id(v.fromRevisionId,"Başlangıç revizyonu"),toRevisionId=id(v.toRevisionId,"Hedef revizyonu");
  const fromRevisionNumber=integer(v.fromRevisionNumber,"Başlangıç revizyon numarası",1),toRevisionNumber=integer(v.toRevisionNumber,"Hedef revizyon numarası",1);
  if(fromRevisionId===toRevisionId||toRevisionNumber<=fromRevisionNumber)throw createSafeValidationError("Hedef revizyon başlangıçtan daha yeni olmalıdır.");
  const fromSourceIntegrityVersion=v.fromSourceIntegrityVersion,toSourceIntegrityVersion=v.toSourceIntegrityVersion;
  if((fromSourceIntegrityVersion!==1&&fromSourceIntegrityVersion!==null)||(toSourceIntegrityVersion!==1&&toSourceIntegrityVersion!==null))throw createSafeValidationError("Kaynak bütünlüğü sürümü geçersiz.");
  const stockSheetManifestComparison=validateManifest(v.stockSheetManifestComparison);
  const stockSheetGroupProvenanceComparison=v.stockSheetGroupProvenanceComparison===undefined?undefined:validateGroupComparison(v.stockSheetGroupProvenanceComparison);
  validateGroupManifestConsistency(stockSheetManifestComparison,stockSheetGroupProvenanceComparison);
  const fromLineCount=integer(v.fromLineCount,"Başlangıç satır adedi"),toLineCount=integer(v.toLineCount,"Hedef satır adedi");
  const c=record(v.counts,"Kaynak eşleme sayaçları");
  keys(c,["addedLineCount","removedLineCount","changedLineCount","unchangedLineCount"],["addedLineCount","removedLineCount","changedLineCount","unchangedLineCount"],"Kaynak eşleme sayaçları");
  const counts={addedLineCount:integer(c.addedLineCount,"Eklenen satır"),removedLineCount:integer(c.removedLineCount,"Kaldırılan satır"),changedLineCount:integer(c.changedLineCount,"Değişen satır"),unchangedLineCount:integer(c.unchangedLineCount,"Değişmeyen satır")};
  if(!Array.isArray(v.changes)||v.changes.length>PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_MAX_CHANGES)throw createSafeValidationError("Kaynak eşleme fark listesi 2.000 kaydı aşamaz.");
  const changes=v.changes.map((entry,i)=>{
    const x=record(entry,"Kaynak eşleme farkı "+(i+1)),req=["type","costLineId","from","to"];
    keys(x,[...req,"changedFields"],req,"Kaynak eşleme farkı");
    if(x.type!=="added"&&x.type!=="removed"&&x.type!=="changed")throw createSafeValidationError("Kaynak eşleme fark türü geçersiz.");
    const costLineId=id(x.costLineId,"Maliyet satırı kimliği"),from=x.from===null?null:validateProvenance(x.from),to=x.to===null?null:validateProvenance(x.to);
    if(x.type==="added"){if(from!==null||to===null||x.changedFields!==undefined)throw createSafeValidationError("Eklenen kaynak satırı yalnızca hedefte bulunmalıdır.");}
    else if(x.type==="removed"){if(from===null||to!==null||x.changedFields!==undefined)throw createSafeValidationError("Kaldırılan kaynak satırı yalnızca başlangıçta bulunmalıdır.");}
    else {
      if(from===null||to===null||!Array.isArray(x.changedFields))throw createSafeValidationError("Değişen kaynak satırı iki snapshot ve changedFields içermelidir.");
      const fields=x.changedFields.map(f=>{if(typeof f!=="string"||!provenanceOrder.includes(f as ProjectQuoteRevisionSourceMapProvenanceChangedField))throw createSafeValidationError("changedFields anahtarı geçersiz.");return f as ProjectQuoteRevisionSourceMapProvenanceChangedField;});
      const expected=provenanceOrder.filter(f=>JSON.stringify(from[f])!==JSON.stringify(to[f]));
      if(!expected.length||JSON.stringify(fields)!==JSON.stringify(expected)||new Set(fields).size!==fields.length)throw createSafeValidationError("changedFields snapshot farkı ve sabit sırayla uyuşmuyor.");
      return {type:"changed" as const,costLineId,from,to,changedFields:fields};
    }
    return {type:x.type as "added"|"removed",costLineId,from,to};
  });
  if(changes.some((x,i)=>i>0&&changes[i-1].costLineId>=x.costLineId))throw createSafeValidationError("Farklar benzersiz costLineId sırasını korumalıdır.");
  const added=changes.filter(x=>x.type==="added").length,removed=changes.filter(x=>x.type==="removed").length,changed=changes.filter(x=>x.type==="changed").length;
  if(added!==counts.addedLineCount||removed!==counts.removedLineCount||changed!==counts.changedLineCount||changes.length!==added+removed+changed||fromLineCount!==removed+changed+counts.unchangedLineCount||toLineCount!==added+changed+counts.unchangedLineCount)throw createSafeValidationError("Kaynak eşleme farkları ve sayaçları uzlaşmıyor.");
  return {schemaVersion:1,projectId,fromRevisionId,fromRevisionNumber,toRevisionId,toRevisionNumber,fromSourceIntegrityVersion:fromSourceIntegrityVersion as 1|null,toSourceIntegrityVersion:toSourceIntegrityVersion as 1|null,stockSheetManifestComparison,...(stockSheetGroupProvenanceComparison===undefined?{}:{stockSheetGroupProvenanceComparison}),fromLineCount,toLineCount,counts,changes};
}
function freeze<T>(value:T):T {
  if(typeof value==="object"&&value!==null&&!Object.isFrozen(value)){for(const child of Object.values(value as unknown as R))freeze(child);Object.freeze(value);}
  return value;
}
function tooLarge(value:string):boolean {
  return value.length>PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES||
    !hasUtf8ByteLengthAtMost(value,PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES);
}
function message(error:unknown,fallback:string):string{return safeThrownMessage(error,fallback);}
function blockedExport(text:string):ProjectQuoteRevisionSourceMapComparisonFileSerializationResult{return Object.freeze({status:"blocked",json:null,diagnostics:Object.freeze([text])});}
function blockedImport(text:string):ProjectQuoteRevisionSourceMapComparisonFileParseResult{return Object.freeze({status:"blocked",file:null,comparison:null,diagnostics:Object.freeze([text])});}

/** Exports provenance only; monetary comparison data remains in its own JSON/CSV contract. */
export function serializeProjectQuoteRevisionSourceMapComparisonFile(value:unknown):ProjectQuoteRevisionSourceMapComparisonFileSerializationResult {
  try {
    // DOM-447: copyJson reflects on the untrusted input with raw Array.isArray/
    // getPrototypeOf/Reflect.ownKeys; opaque reflection failures (revoked or
    // throwing-trap Proxies at any depth) surface the registered label
    // diagnostic instead of collapsing to the whole-export generic, while
    // registered copy diagnostics (accessor/sparse/class/cyclic inputs) pass
    // through unchanged (DOM-426..446 pattern).
    let copied:unknown;
    try {
      copied=copyJson(value);
    } catch (error) {
      throw createSafeValidationError(message(error,"Kaynak eşleme sonucu güvenli biçimde incelenemedi."));
    }
    const r=record(copied,"Kaynak eşleme sonucu");
    keys(r,["status","comparison","diagnostics"],["status","comparison","diagnostics"],"Kaynak eşleme sonucu");
    if(r.status!=="ready"||!Array.isArray(r.diagnostics)||r.diagnostics.length!==0)throw createSafeValidationError("Yalnızca tanısız hazır kaynak karşılaştırması aktarılabilir.");
    const comparison=validateComparison(r.comparison);
    const file:ProjectQuoteRevisionSourceMapComparisonFile={fileType:PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE,schemaVersion:1,comparison};
    const json=JSON.stringify(file);
    if(typeof json!=="string"||tooLarge(json))throw createSafeValidationError("Kaynak karşılaştırma JSON dosyası 1 MiB UTF-8 sınırını aşamaz.");
    return Object.freeze({status:"ready",json,diagnostics:Object.freeze([])});
  } catch(error) {return blockedExport(message(error,"Kaynak karşılaştırması güvenli biçimde aktarılamadı."));}
}

/** Imports only standalone provenance comparison JSON v1; monetary comparison files are separate. */
export function parseProjectQuoteRevisionSourceMapComparisonFile(value:unknown):ProjectQuoteRevisionSourceMapComparisonFileParseResult {
  if(typeof value!=="string")return blockedImport("Kaynak karşılaştırma dosyası JSON metni olmalıdır.");
  if(tooLarge(value))return blockedImport("Kaynak karşılaştırma JSON dosyası 1 MiB UTF-8 sınırını aşamaz.");
  // copyJson counts the root value at depth 0 and accepts values through depth 64;
  // the scanner counts the root object as frame 1, so its equivalent budget is 65.
  if(preflightJsonDuplicateObjectKeys(value,MAX_JSON_VALUE_DEPTH+1)==="duplicate") {
    return blockedImport("Kaynak karşılaştırma dosyası yinelenen JSON nesne anahtarı içeriyor.");
  }
  let parsed:unknown;
  try{parsed=JSON.parse(value) as unknown;}catch{return blockedImport("Kaynak karşılaştırma dosyası geçerli JSON içermiyor.");}
  try {
    const copied=copyJson(parsed),r=record(copied,"Kaynak karşılaştırma zarfı");
    keys(r,["fileType","schemaVersion","comparison"],["fileType","schemaVersion","comparison"],"Kaynak karşılaştırma zarfı");
    if(r.fileType!==PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE)throw createSafeValidationError("Dosya türü MobilyaCAD kaynak karşılaştırması değildir.");
    if(r.schemaVersion!==1)throw createSafeValidationError("Desteklenmeyen kaynak karşılaştırma JSON sürümü.");
    const comparison=freeze(validateComparison(r.comparison));
    const file=freeze({fileType:PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE,schemaVersion:1 as const,comparison});
    return Object.freeze({status:"ready",file,comparison,diagnostics:Object.freeze([])});
  } catch(error) {return blockedImport(message(error,"Kaynak karşılaştırma dosyası güvenli biçimde okunamadı."));}
}
