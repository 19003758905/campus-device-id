(function attachIdentifierCore(root, factory) {
  "use strict";

  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.IdentifierCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function createIdentifierCore() {
  "use strict";

  function scalarValue(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
    if (typeof value !== "string") {
      return null;
    }
    var trimmed = value.trim();
    return trimmed || null;
  }

  function normalizeIdentifier(payload) {
    if (typeof payload === "string" || typeof payload === "number") {
      return scalarValue(payload);
    }
    if (!payload || typeof payload !== "object") {
      return null;
    }

    var fields = ["uuid", "deviceId", "id"];
    for (var index = 0; index < fields.length; index += 1) {
      var value = scalarValue(payload[fields[index]]);
      if (value) {
        return value;
      }
    }
    return null;
  }

  return {
    normalizeIdentifier: normalizeIdentifier
  };
});
