"use client";

export function flyToCart(from: HTMLElement, imageUrl: string): void {
  if (!motionAllowed()) return;
  const target = document.getElementById("cart-target");
  if (!target || !imageUrl) return;

  const start = from.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const width = Math.max(48, Math.min(start.width, 120));
  const height = Math.max(48, Math.min(start.height, 120));
  const ghost = document.createElement("img");
  ghost.className = "fly-photo";
  ghost.alt = "";
  ghost.src = imageUrl;
  ghost.style.left = `${start.left + start.width / 2 - width / 2}px`;
  ghost.style.top = `${start.top + start.height / 2 - height / 2}px`;
  ghost.style.width = `${width}px`;
  ghost.style.height = `${height}px`;
  document.body.append(ghost);

  const dx = end.left + end.width / 2 - (start.left + start.width / 2);
  const dy = end.top + end.height / 2 - (start.top + start.height / 2);
  const animation = ghost.animate(
    [
      { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.18)`, opacity: 0.15 },
    ],
    { duration: 680, easing: "cubic-bezier(0.2, 0.75, 0.2, 1)", fill: "forwards" },
  );
  const remove = () => ghost.remove();
  animation.onfinish = remove;
  animation.oncancel = remove;
}

export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
