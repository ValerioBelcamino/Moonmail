// The two recorded recoveries share a fault. Each recording has its own end step.
const bend = 12;

export function trackHeight(position: number, fork: number, lane: number) {
  const u = Math.max(0, Math.min(1, (position - fork) / bend));
  return 50 + (lane - 50) * u * u * (3 - 2 * u);
}

export function playbackTimeline(
  slider: HTMLInputElement,
  choose: (recording: string) => void,
  revisit: () => void,
) {
  const timeline = document.getElementById("timeline")!;
  const pins = document.getElementById("pins")!;
  const track = document.getElementById("fork-track")!;
  const junction = document.getElementById("breakdown-pin")!;
  const cursor = document.getElementById("time-cursor")!;
  const prompt = document.getElementById("recovery-prompt")!;
  const choices = document.getElementById("recovery")!;
  const buttons = choices.querySelectorAll<HTMLButtonElement>("button");
  const paths = track.querySelectorAll<SVGPathElement>("[data-route]");
  const lane = (name: string) => name === "post" ? 25 : 75;
  let fault: number | undefined, fork = 0, end = 1, recording = "";

  junction.onclick = revisit;
  for (const button of buttons) button.onclick = () => choose(button.value);
  for (const hit of track.querySelectorAll<SVGPathElement>(".route-hit"))
    hit.onclick = () => choose(hit.dataset.route!);

  function configure(last: number, ticks: number[], file: string, faultTick?: number) {
    end = last;
    recording = file;
    fault = faultTick;
    slider.max = String(last);
    const branched = fault !== undefined;
    timeline.classList.toggle("branched", branched);
    track.hidden = choices.hidden = prompt.hidden = !branched;
    delete timeline.dataset.following;
    if (fault !== undefined) {
      fork = 100 * fault / end;
      junction.style.left = fork + "%";
      junction.setAttribute("aria-label", "Return to forklift failure at step " + fault);
      track.querySelector("#shared-track")!.setAttribute("d", `M0 50 H${fork}`);
      for (const path of paths) {
        const y = lane(path.dataset.route!);
        path.setAttribute("d",
          `M${fork} 50 C${fork + bend / 3} 50 ${fork + 2 * bend / 3} ${y} ${fork + bend} ${y} H100`);
      }
    }
    pins.replaceChildren();
    for (const tick of ticks) {
      const marker = document.createElement("i");
      const x = 100 * tick / Math.max(1, end);
      marker.style.left = x + "%";
      if (fault !== undefined) {
        marker.style.top = trackHeight(x, fork, lane(file)) + "%";
        marker.classList.toggle("after-fault", tick >= fault);
      }
      pins.append(marker);
    }
  }

  function update(tick: number) {
    slider.value = String(tick);
    const step = Math.floor(tick);
    const valueText = "Step " + step;
    if (slider.getAttribute("aria-valuetext") !== valueText)
      slider.setAttribute("aria-valuetext", valueText);
    if (fault === undefined) return;
    const following = step > fault ? recording : "";
    if (timeline.dataset.following !== following) {
      timeline.dataset.following = following;
      for (const button of buttons)
        button.setAttribute("aria-pressed", String(button.value === following));
      for (const path of paths)
        path.classList.toggle("selected", path.dataset.route === following);
    }
    const x = step === fault ? fork : 100 * tick / end;
    cursor.style.left = x + "%";
    cursor.style.top = trackHeight(x, fork, lane(recording)) + "%";
  }
  return { configure, update };
}
