console.log(
  "PRISM background service worker started."
);

chrome.runtime.onMessage.addListener(
  (message, _sender, sendResponse) => {

    if (message.type !== "POPUP_REQUEST") {
      return true;
    }

    chrome.tabs.query(
      {
        active: true,
        currentWindow: true
      },
      (tabs) => {

        const activeTab = tabs[0];

        if (!activeTab?.id) {

          sendResponse({
            success: false,
            message: "No active tab found."
          });

          return;
        }

        chrome.tabs.sendMessage(
          activeTab.id,
          message.payload,
          (response) => {

            if (chrome.runtime.lastError) {

              console.error(
                "PRISM communication error:",
                chrome.runtime.lastError.message
              );

              sendResponse({
                success: false,
                message:
                  "Could not communicate with the webpage."
              });

              return;
            }

            sendResponse(response);
          }
        );
      }
    );

    return true;
  }
);