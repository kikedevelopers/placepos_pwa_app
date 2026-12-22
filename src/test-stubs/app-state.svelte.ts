/** Doble de `$app/state` y `goto`: la URL cambia y los componentes reaccionan. */
export const page = $state({
  url: new URL("http://pwa.test/chats"),
  state: {} as Record<string, unknown>,
});

const stack: { url: URL; state: Record<string, unknown> }[] = [];

export const goto = async (
  path: string,
  options: { replaceState?: boolean; state?: Record<string, unknown> } = {},
): Promise<void> => {
  if (!options.replaceState) stack.push({ url: page.url, state: page.state });
  page.url = new URL(path, "http://pwa.test");
  page.state = options.state ?? {};
};

/** El gesto de "atrás" del navegador. */
export const goBack = (): void => {
  const previous = stack.pop();
  if (!previous) return;
  page.url = previous.url;
  page.state = previous.state;
};

export const resetPage = (path = "/chats"): void => {
  stack.length = 0;
  page.url = new URL(path, "http://pwa.test");
  page.state = {};
};
