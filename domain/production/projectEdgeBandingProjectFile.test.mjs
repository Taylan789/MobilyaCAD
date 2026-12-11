import assert from "node:assert/strict";
import test from "node:test";
import {
  PROJECT_EDGE_BANDING_ASSIGNMENTS_FIELD,
  readProjectEdgeBandingAssignmentsFromProjectFile,
  updateProjectEdgeBandingAssignmentsInProjectFile
} from "./projectEdgeBandingProjectFile.ts";

function createV1Project(overrides = {}) {
  return {
    format: "MobilyaCAD",
    formatVersion: 1,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [],
    ...overrides
  };
}

function createV2Project(overrides = {}) {
  return {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId: "project-42",
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [],
    ...overrides
  };
}

function assertBlocked(result, pattern) {
  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.equal(result.assignments, null);
  assert.ok(result.diagnostics.length > 0);
  if (pattern) assert.match(result.diagnostics.join(" "), pattern);
}

test("legacy v1 without the extension is read without mutation", () => {
  const project = createV1Project();
  const read = readProjectEdgeBandingAssignmentsFromProjectFile(project);
  assert.equal(read.status, "legacy");
  assert.equal(read.projectVersion, 1);
  assert.equal(read.assignments, null);
  assert.equal(PROJECT_EDGE_BANDING_ASSIGNMENTS_FIELD in project, false);
});

test("legacy v1 whole-Part assignments update and JSON round-trip without directional fields", () => {
  const project = createV1Project();
  const assignments = [
    { partId: "part-left", edgeBandingId: "pvc-default", unit: "m" },
    { partId: "part-top", edgeBandingId: "pvc-top", unit: "mm" }
  ];
  const updated = updateProjectEdgeBandingAssignmentsInProjectFile(project, assignments);
  assert.equal(updated.status, "ready");
  assert.ok(updated.project);
  assert.equal(PROJECT_EDGE_BANDING_ASSIGNMENTS_FIELD in project, false);
  assert.deepEqual(updated.project.room, project.room);
  const parsed = JSON.parse(JSON.stringify(updated.project));
  const read = readProjectEdgeBandingAssignmentsFromProjectFile(parsed);
  assert.equal(read.status, "ready");
  assert.deepEqual(read.assignments, assignments);
  assert.equal("edge" in read.assignments[0], false);
});

test("v1 directional assignment writes are blocked and original project remains untouched", () => {
  const project = createV1Project();
  assertBlocked(
    updateProjectEdgeBandingAssignmentsInProjectFile(project, [
      { partId: "part-left", edge: "top", edgeBandingId: "pvc-top", unit: "m" }
    ]),
    /desteklenmeyen alan: edge/
  );
  assert.equal(PROJECT_EDGE_BANDING_ASSIGNMENTS_FIELD in project, false);
});

test("v1 directional extension read blocks instead of silently discarding the edge", () => {
  const read = readProjectEdgeBandingAssignmentsFromProjectFile(createV1Project({
    edgeBandingAssignments: [{ partId: "part-left", edge: "top", edgeBandingId: "pvc-top", unit: "m" }]
  }));
  assert.equal(read.status, "blocked");
  assert.equal(read.assignments, null);
  assert.match(read.diagnostics[0], /desteklenmeyen alan: edge/);
});

test("v2 preserves whole-Part fallback and per-edge overrides through project JSON round-trip", () => {
  const project = createV2Project({ quoteRevisionHistory: { schemaVersion: 1, projectId: "project-42", revisions: [] } });
  const assignments = [
    { partId: "part-left", edgeBandingId: "pvc-default", unit: "mm" },
    { partId: "part-left", edge: "top", edgeBandingId: "pvc-top", unit: "m" },
    { partId: "part-left", edge: "right", edgeBandingId: "pvc-right", unit: "mm" },
    { partId: "part-top", edge: "left", edgeBandingId: "pvc-left", unit: "m" }
  ];
  const updated = updateProjectEdgeBandingAssignmentsInProjectFile(project, assignments);
  assert.equal(updated.status, "ready");
  assert.ok(updated.project);
  assert.equal(project.edgeBandingAssignments, undefined);
  assert.deepEqual(updated.project.quoteRevisionHistory, project.quoteRevisionHistory);
  const read = readProjectEdgeBandingAssignmentsFromProjectFile(JSON.parse(JSON.stringify(updated.project)));
  assert.equal(read.status, "ready");
  assert.equal(read.projectVersion, 2);
  assert.deepEqual(read.assignments, assignments);
});

test("v2 missing extension is empty and can be written as an empty list", () => {
  const project = createV2Project();
  const read = readProjectEdgeBandingAssignmentsFromProjectFile(project);
  assert.equal(read.status, "empty");
  assert.deepEqual(read.assignments, []);
  const updated = updateProjectEdgeBandingAssignmentsInProjectFile(project, []);
  assert.equal(updated.status, "empty");
  assert.ok(updated.project);
  assert.deepEqual(updated.project.edgeBandingAssignments, []);
  assert.equal(project.edgeBandingAssignments, undefined);
});

test("strict validation blocks duplicate keys, invalid IDs/units, unsupported edge and extra fields", () => {
  const project = createV2Project();
  const cases = [
    {
      assignments: [
        { partId: "part-left", edge: "top", edgeBandingId: "pvc-a", unit: "mm" },
        { partId: "part-left", edge: "top", edgeBandingId: "pvc-b", unit: "m" }
      ],
      message: /yinelenen kenar bandı ataması/
    },
    {
      assignments: [{ partId: " part-left", edgeBandingId: "pvc-a", unit: "mm" }],
      message: /parça kimliği geçersiz/
    },
    {
      assignments: [{ partId: "part-left", edgeBandingId: "PVC A", unit: "mm" }],
      message: /katalog kimliği geçersiz/
    },
    {
      assignments: [{ partId: "part-left", edgeBandingId: "pvc-a", unit: "cm" }],
      message: /birimi yalnızca mm veya m/
    },
    {
      assignments: [{ partId: "part-left", edge: "front", edgeBandingId: "pvc-a", unit: "mm" }],
      message: /yönü top, bottom, left veya right/
    },
    {
      assignments: [{ partId: "part-left", edge: "top", edgeBandingId: "pvc-a", unit: "mm", thicknessMm: 1 }],
      message: /desteklenmeyen alan: thicknessMm/
    }
  ];
  for (const item of cases) assertBlocked(updateProjectEdgeBandingAssignmentsInProjectFile(project, item.assignments), item.message);
  assert.equal(project.edgeBandingAssignments, undefined);
});

test("v2 requires stable projectId; unknown project versions and malformed JSON envelopes block", () => {
  assertBlocked(
    updateProjectEdgeBandingAssignmentsInProjectFile(createV2Project({ projectId: undefined }), []),
    /kararlı ve geçerli projectId/
  );
  assert.equal(
    readProjectEdgeBandingAssignmentsFromProjectFile(createV2Project({ formatVersion: 3 })).status,
    "blocked"
  );
  assert.equal(
    readProjectEdgeBandingAssignmentsFromProjectFile("{").status,
    "blocked"
  );
});


test("DOM-305 blocks project-envelope accessors without executing them", () => {
  let getterCalls = 0;
  const unsafeProject = createV2Project();
  Object.defineProperty(unsafeProject, "format", {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls += 1;
      return "MobilyaCAD";
    }
  });

  const read = readProjectEdgeBandingAssignmentsFromProjectFile(unsafeProject);
  assert.equal(read.status, "blocked");
  assert.equal(read.assignments, null);
  assert.match(read.diagnostics.join(" "), /own enumerable data property/);

  const write = updateProjectEdgeBandingAssignmentsInProjectFile(unsafeProject, []);
  assertBlocked(write, /own enumerable data property/);
  assert.equal(getterCalls, 0);
});

test("DOM-305 blocks assignment accessors atomically without executing them", () => {
  let getterCalls = 0;
  const unsafeAssignment = {
    edgeBandingId: "pvc-top",
    unit: "mm"
  };
  Object.defineProperty(unsafeAssignment, "partId", {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls += 1;
      return "part-top";
    }
  });

  const read = readProjectEdgeBandingAssignmentsFromProjectFile(
    createV2Project({ edgeBandingAssignments: [unsafeAssignment] })
  );
  assert.equal(read.status, "blocked");
  assert.equal(read.assignments, null);

  const write = updateProjectEdgeBandingAssignmentsInProjectFile(
    createV2Project(),
    [unsafeAssignment]
  );
  assertBlocked(write, /own enumerable data property/);
  assert.equal(getterCalls, 0);
});

test("DOM-305 contains project and assignment reflection-trap failures", () => {
  const projectProxy = new Proxy(createV2Project(), {
    getOwnPropertyDescriptor(target, key) {
      if (key === "format") throw new Error("project descriptor trap failed");
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
  const projectRead = readProjectEdgeBandingAssignmentsFromProjectFile(projectProxy);
  assert.equal(projectRead.status, "blocked");
  assert.equal(projectRead.assignments, null);
  // DOM-386: opaque trap messages must not leak; only the registered generic diagnostic surfaces.
  assert.deepEqual(projectRead.diagnostics, ["MobilyaCAD proje zarfı güvenli biçimde okunamadı."]);
  assert.equal(JSON.stringify(projectRead).includes("project descriptor trap failed"), false);
  assertBlocked(updateProjectEdgeBandingAssignmentsInProjectFile(projectProxy, []), /güvenli biçimde okunamadı/);

  const assignmentProxy = new Proxy(
    { partId: "part-top", edgeBandingId: "pvc-top", unit: "mm" },
    {
      getOwnPropertyDescriptor(target, key) {
        if (key === "partId") throw new Error("assignment descriptor trap failed");
        return Reflect.getOwnPropertyDescriptor(target, key);
      }
    }
  );
  const assignmentRead = readProjectEdgeBandingAssignmentsFromProjectFile(
    createV2Project({ edgeBandingAssignments: [assignmentProxy] })
  );
  assert.equal(assignmentRead.status, "blocked");
  assert.equal(assignmentRead.assignments, null);
  // DOM-386: opaque trap messages must not leak; only the registered generic diagnostic surfaces.
  assert.deepEqual(assignmentRead.diagnostics, ["Kenar bandı atamaları güvenli biçimde okunamadı."]);
  assert.equal(JSON.stringify(assignmentRead).includes("assignment descriptor trap failed"), false);
});

test("DOM-305 malformed saved assignments cannot be silently overwritten", () => {
  const malformed = createV2Project({
    edgeBandingAssignments: [
      { partId: "part-top", edgeBandingId: "PVC TOP", unit: "mm" }
    ]
  });
  const originalAssignments = malformed.edgeBandingAssignments;
  const write = updateProjectEdgeBandingAssignmentsInProjectFile(malformed, [
    { partId: "part-top", edgeBandingId: "pvc-valid", unit: "mm" }
  ]);
  assertBlocked(write, /katalog kimliği geçersiz/);
  assert.strictEqual(malformed.edgeBandingAssignments, originalAssignments);
});

test("DOM-305 update preserves own __proto__ vendor metadata as JSON data", () => {
  const vendorMetadata = JSON.parse('{"__proto__":{"marker":"preserved"}}');
  const original = createV2Project({ vendorMetadata });
  const write = updateProjectEdgeBandingAssignmentsInProjectFile(original, [
    { partId: "part-top", edgeBandingId: "pvc-top", unit: "mm" }
  ]);
  assert.equal(write.status, "ready");
  assert.ok(write.project);
  assert.equal(Object.prototype.hasOwnProperty.call(write.project.vendorMetadata, "__proto__"), true);
  assert.deepEqual(write.project.vendorMetadata["__proto__"], { marker: "preserved" });
  assert.equal(Object.prototype.hasOwnProperty.call(original, "edgeBandingAssignments"), false);
});

test("DOM-386 opaque Proxy reflection failures never leak messages at read or update entry points", () => {
  const secret = "SECRET-EDGE-PROJECT-FILE-PROXY-MESSAGE";
  const hostileProxy = (value) => new Proxy(value, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); },
    getOwnPropertyNames() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });

  const rootRead = readProjectEdgeBandingAssignmentsFromProjectFile(hostileProxy(createV2Project()));
  assert.equal(rootRead.status, "blocked");
  assert.equal(rootRead.assignments, null);
  assert.deepEqual(rootRead.diagnostics, ["MobilyaCAD proje zarfı güvenli biçimde okunamadı."]);
  assert.equal(JSON.stringify(rootRead).includes(secret), false);

  const rootUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(hostileProxy(createV2Project()), []);
  assert.equal(rootUpdate.status, "blocked");
  assert.equal(rootUpdate.project, null);
  assert.equal(rootUpdate.assignments, null);
  assert.deepEqual(rootUpdate.diagnostics, ["MobilyaCAD proje zarfı güvenli biçimde okunamadı."]);
  assert.equal(JSON.stringify(rootUpdate).includes(secret), false);

  const nestedRead = readProjectEdgeBandingAssignmentsFromProjectFile(createV2Project({
    edgeBandingAssignments: [hostileProxy({ partId: "part-top", edgeBandingId: "pvc-top", unit: "mm" })]
  }));
  assert.equal(nestedRead.status, "blocked");
  assert.equal(nestedRead.assignments, null);
  assert.deepEqual(nestedRead.diagnostics, ["Kenar bandı atamaları güvenli biçimde okunamadı."]);
  assert.equal(JSON.stringify(nestedRead).includes(secret), false);

  const nestedUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(
    createV2Project(),
    [hostileProxy({ partId: "part-top", edgeBandingId: "pvc-top", unit: "mm" })]
  );
  assert.equal(nestedUpdate.status, "blocked");
  assert.equal(nestedUpdate.project, null);
  assert.equal(nestedUpdate.assignments, null);
  assert.deepEqual(nestedUpdate.diagnostics, ["Kenar bandı atamaları güvenli biçimde güncellenemedi."]);
  assert.equal(JSON.stringify(nestedUpdate).includes(secret), false);

  let getterRuns = 0;
  const accessorProject = createV2Project();
  Object.defineProperty(accessorProject, "format", {
    enumerable: true,
    get() { getterRuns += 1; return "MobilyaCAD"; }
  });
  const accessorRead = readProjectEdgeBandingAssignmentsFromProjectFile(accessorProject);
  assert.equal(accessorRead.status, "blocked");
  assert.match(accessorRead.diagnostics.join(" "), /own enumerable data property/);
  assert.equal(getterRuns, 0);

  const validProject = createV2Project({
    edgeBandingAssignments: [
      { partId: "part-top", edgeBandingId: "pvc-top", unit: "mm" },
      { partId: "part-top", edge: "left", edgeBandingId: "pvc-left", unit: "m" }
    ]
  });
  const validRead = readProjectEdgeBandingAssignmentsFromProjectFile(validProject);
  assert.equal(validRead.status, "ready", validRead.diagnostics.join(" | "));
  assert.deepEqual(validRead.assignments, validProject.edgeBandingAssignments);
  const validUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(validProject, validProject.edgeBandingAssignments);
  assert.equal(validUpdate.status, "ready", validUpdate.diagnostics.join(" | "));
  assert.deepEqual(validUpdate.assignments, validProject.edgeBandingAssignments);
});

test("DOM-443 assignments list/entry classification surfaces label diagnostics for revoked and throwing inputs", () => {
  const validAssignments = [
    { partId: "part-top", edgeBandingId: "pvc-top", unit: "mm" },
    { partId: "part-top", edge: "left", edgeBandingId: "pvc-left", unit: "m" }
  ];
  const validUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(createV2Project(), structuredClone(validAssignments));
  assert.equal(validUpdate.status, "ready", validUpdate.diagnostics.join(" | "));
  assert.deepEqual(validUpdate.assignments, validAssignments);

  // DOM-443: validateAssignments classified the list and each entry with raw
  // Array.isArray outside any inspect guard, so a revoked/throwing list or
  // entry collapsed to the whole-entry generic instead of its label
  // diagnostic (DOM-442 precedent for the same raw-classification shape).
  const project = createV2Project();
  const projectSnapshot = structuredClone(project);

  const revokedList = Proxy.revocable([], {});
  revokedList.revoke();
  const revokedUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(project, revokedList.proxy);
  assertBlocked(revokedUpdate);
  assert.deepEqual(revokedUpdate.diagnostics, ["Kenar bandı atama listesi güvenli biçimde incelenemedi."]);

  const revokedRead = readProjectEdgeBandingAssignmentsFromProjectFile(
    createV2Project({ edgeBandingAssignments: revokedList.proxy })
  );
  assert.equal(revokedRead.status, "blocked");
  assert.equal(revokedRead.assignments, null);
  assert.deepEqual(revokedRead.diagnostics, ["Kenar bandı atama listesi güvenli biçimde incelenemedi."]);

  const secret = "SECRET-EDGE-ASSIGNMENTS-LIST-PROXY-MESSAGE";
  const throwingList = new Proxy([], {
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const throwingUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(project, throwingList);
  assertBlocked(throwingUpdate);
  assert.deepEqual(throwingUpdate.diagnostics, ["Kenar bandı atama listesi güvenli biçimde incelenemedi."]);
  assert.equal(JSON.stringify(throwingUpdate).includes(secret), false);

  const revokedEntry = Proxy.revocable({}, {});
  revokedEntry.revoke();
  const entryUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(project, [revokedEntry.proxy]);
  assertBlocked(entryUpdate);
  assert.deepEqual(entryUpdate.diagnostics, ["Kenar bandı atamasının 1. kaydı güvenli biçimde incelenemedi."]);
  for (const result of [revokedUpdate, revokedRead, entryUpdate]) {
    const text = result.diagnostics.join(" ");
    assert.ok(!text.includes("IsArray") && !text.includes("revoked"), "opak yansıma hatası sızdırmamalıdır");
  }

  // Dense non-list inputs keep their specific diagnostic.
  const stringUpdate = updateProjectEdgeBandingAssignmentsInProjectFile(project, "nope");
  assertBlocked(stringUpdate);
  assert.deepEqual(stringUpdate.diagnostics, ["Kenar bandı atamaları bir liste olmalıdır."]);

  assert.deepEqual(project, projectSnapshot, "kaynak proje zarfı değişmemelidir");
});
