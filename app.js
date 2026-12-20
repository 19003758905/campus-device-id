(function startDeviceIdentifierPage() {
  "use strict";

  var core = window.IdentifierCore;
  var views = {
    loading: document.getElementById("loadingView"),
    outside: document.getElementById("outsideView"),
    success: document.getElementById("successView")
  };
  var identifierText = document.getElementById("identifierText");
  var copyButton = document.getElementById("copyButton");

  var received = false;
  var identifier = "";
  var retryTimers = [];
  var deadlineTimer = 0;
  var copyTimer = 0;

  function platformKind() {
    var userAgent = navigator.userAgent || "";
    var isIPadDesktopMode = /Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1;
    return /iPad|iPhone|iPod/i.test(userAgent) || isIPadDesktopMode ? "ios" : "android";
  }

  function setView(name) {
    views.loading.hidden = name !== "loading";
    views.outside.hidden = name !== "outside";
    views.success.hidden = name !== "success";
  }

  function stopWaiting() {
    retryTimers.forEach(window.clearTimeout);
    window.clearTimeout(deadlineTimer);
  }

  function hasCordovaExec() {
    return Boolean(window.cordova && typeof window.cordova.exec === "function");
  }

  function acceptPayload(payload) {
    if (received) {
      return;
    }
    var value = core.normalizeIdentifier(payload);
    if (!value) {
      return;
    }

    received = true;
    identifier = value;
    stopWaiting();
    identifierText.textContent = value;
    setView("success");
  }

  function invokeMampDevice() {
    if (received || !hasCordovaExec()) {
      return;
    }
    try {
      window.cordova.exec(
        acceptPayload,
        function ignoreNativeError() {},
        "MAMPDevice",
        "getDeviceInfo",
        []
      );
    } catch (error) {
      // Some Android Cordova versions throw until the native bridge secret is ready.
    }
  }

  function invokeBhMobile() {
    if (received) {
      return;
    }
    try {
      var bridge = window.BH_MOBILE;
      if (bridge && bridge.device && typeof bridge.device.getDeviceId === "function") {
        bridge.device.getDeviceId(acceptPayload);
      }
    } catch (error) {
      // Legacy bridge failures must not block normal retries.
    }
  }

  function invokeWindowDevice() {
    if (received) {
      return;
    }
    try {
      if (window.device && window.device.uuid) {
        acceptPayload({ deviceId: window.device.uuid });
      }
    } catch (error) {
      // Ignore incompatible globals.
    }
  }

  function attemptAll() {
    if (received) {
      return;
    }
    invokeMampDevice();
    invokeBhMobile();
    invokeWindowDevice();
  }

  function showOutsideMessage() {
    if (!received) {
      setView("outside");
    }
  }

  function legacyCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    area.style.top = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    var copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }
    area.remove();
    return copied;
  }

  function showCopied(copied) {
    window.clearTimeout(copyTimer);
    copyButton.textContent = copied ? "已复制" : "请长按ID复制";
    copyTimer = window.setTimeout(function resetButton() {
      copyButton.textContent = "复制ID";
    }, 1800);
  }

  function copyIdentifier() {
    if (!identifier) {
      return;
    }
    var fallback = function useFallback() {
      showCopied(legacyCopy(identifier));
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(identifier).then(function copied() {
        showCopied(true);
      }, fallback);
      return;
    }
    fallback();
  }

  function loadBridgeScript() {
    if (hasCordovaExec()) {
      return;
    }
    var script = document.createElement("script");
    script.src = platformKind() === "ios"
      ? "vendor/cordova-ios.js"
      : "vendor/cordova-android.js";
    script.async = true;
    script.addEventListener("load", invokeMampDevice);
    document.head.appendChild(script);
  }

  copyButton.addEventListener("click", copyIdentifier);
  document.addEventListener("deviceready", attemptAll, false);

  setView("loading");
  loadBridgeScript();

  [120, 350, 800, 1500, 2600].forEach(function scheduleAttempt(delay, index) {
    retryTimers.push(window.setTimeout(function retryAttempt() {
      invokeMampDevice();
      if (index >= 2) {
        invokeBhMobile();
        invokeWindowDevice();
      }
    }, delay));
  });

  deadlineTimer = window.setTimeout(showOutsideMessage, 3500);
})();
