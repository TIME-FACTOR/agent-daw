// SPDX-License-Identifier: AGPL-3.0-only
// Studio window switcher: inside AGENT DAW, ask the host to bring AGENT DAW, SoundScrypt or
// Agent Rack forward (POST /v1/open). Hidden when the rack runs outside AGENT DAW.
// [impl->req~ao-dec-1229~1]
const rooms = document.getElementById("arRooms");
const status = document.getElementById("arRoomStatus");
if (rooms && location.pathname.startsWith("/agent-rack/")) {
  rooms.hidden = false;
  rooms.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-room]");
    const target = button?.dataset.room;
    if (!target || target === "agent-rack") return;
    try {
      const response = await fetch("/v1/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      if (!response.ok) throw new Error(String(response.status));
      status.textContent = "";
    } catch {
      status.textContent = "AGENT DAW did not answer. Try again in a moment.";
    }
  });
}
