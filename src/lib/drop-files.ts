interface WebkitFileEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void;
  createReader?: () => {
    readEntries: (
      cb: (entries: WebkitFileEntry[]) => void,
      err?: (e: unknown) => void
    ) => void;
  };
}

async function readEntryFiles(entry: WebkitFileEntry): Promise<File[]> {
  if (entry.isFile && entry.file) {
    return new Promise((resolve) => {
      entry.file!(
        (f) => resolve([f]),
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader();
    const allEntries: WebkitFileEntry[] = [];
    const readBatch = (): Promise<void> =>
      new Promise((resolve) => {
        reader.readEntries(
          async (batch) => {
            if (!batch || batch.length === 0) {
              resolve();
              return;
            }
            allEntries.push(...batch);
            await readBatch();
            resolve();
          },
          () => resolve()
        );
      });
    await readBatch();
    const nested = await Promise.all(allEntries.map(readEntryFiles));
    return nested.flat();
  }
  return [];
}

export async function extractDroppedFiles(
  dataTransfer: DataTransfer | null | undefined
): Promise<File[]> {
  if (!dataTransfer) return [];

  // Snapshot synchronous FileList before any async entry traversal
  const fallbackFiles = Array.from(dataTransfer.files || []);
  const collected: File[] = [];

  if (dataTransfer.items && dataTransfer.items.length > 0) {
    const items = Array.from(dataTransfer.items);
    const entries: WebkitFileEntry[] = [];

    for (const item of items) {
      if (item.kind !== "file") continue;
      const withEntry = item as DataTransferItem & {
        webkitGetAsEntry?: () => WebkitFileEntry | null;
      };
      const entry =
        typeof withEntry.webkitGetAsEntry === "function"
          ? withEntry.webkitGetAsEntry()
          : null;
      if (entry) {
        entries.push(entry);
      } else {
        const file = item.getAsFile();
        if (file) collected.push(file);
      }
    }

    if (entries.length > 0) {
      const fromEntries = await Promise.all(entries.map(readEntryFiles));
      collected.push(...fromEntries.flat());
    }
  }

  if (collected.length === 0 && fallbackFiles.length > 0) {
    collected.push(...fallbackFiles);
  }

  // Filter out 0-byte directory stubs that lack a real extension when dragged directly
  return collected.filter(
    (f) => f.size > 0 || /\.[a-z0-9]{1,8}$/i.test(f.name)
  );
}
