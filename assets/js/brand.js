// Brand page: the copy buttons beside each colour value. The values are plain,
// selectable text; the buttons only appear when the Clipboard API is there.
(function () {
  "use strict";

  if (!navigator.clipboard || !window.isSecureContext) {
    return;
  }
  var status = document.querySelector("[data-copy-status]");
  var buttons = document.querySelectorAll("button[data-copy]");
  var statusOwner;
  Array.prototype.forEach.call(buttons, function (button) {
    var timer;
    button.hidden = false;
    button.addEventListener("click", function () {
      window.clearTimeout(timer);
      var value = button.getAttribute("data-copy");
      navigator.clipboard.writeText(value).then(function () {
        button.textContent = "Copied";
        button.classList.add("is-copied");
        button.classList.remove("is-copy-failed");
        if (status) {
          status.textContent = value + " copied";
        }
      }, function () {
        button.textContent = "Copy failed";
        button.classList.remove("is-copied");
        button.classList.add("is-copy-failed");
        if (status) {
          status.textContent = "Copy failed. Select the color value and copy it manually.";
        }
      }).then(function () {
        statusOwner = button;
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          button.textContent = "Copy";
          button.classList.remove("is-copied", "is-copy-failed");
          if (status && statusOwner === button) {
            status.textContent = "";
          }
        }, 2200);
      });
    });
  });
})();
