window.localTextEditor = (() => {
    let fileHandle = null;
    let fallbackFile = null;
    let beforeUnloadHandler = null;
    let keyboardShortcutHandler = null;

    async function requestWritePermission() {
        if (!fileHandle) {
            return false;
        }

        if (!fileHandle.queryPermission || !fileHandle.requestPermission) {
            return false;
        }

        const options = { mode: "readwrite" };
        const currentPermission = await fileHandle.queryPermission(options);

        if (currentPermission === "granted") {
            return true;
        }

        return await fileHandle.requestPermission(options) === "granted";
    }

    return {
        registerKeyboardShortcuts: (dotNetReference) => {
            if (keyboardShortcutHandler) {
                document.removeEventListener("keydown", keyboardShortcutHandler, true);
            }

            keyboardShortcutHandler = (event) => {
                if (!event.ctrlKey || event.altKey || event.metaKey || event.isComposing) {
                    return;
                }

                if (event.shiftKey) {
                    return;
                }

                const shortcuts = {
                    KeyO: "o",
                    KeyS: "s",
                    KeyF: "f",
                    KeyZ: "z",
                    KeyY: "y"
                };
                const shortcut = shortcuts[event.code];
                if (!shortcut) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();
                void dotNetReference.invokeMethodAsync("HandleShortcut", shortcut);
            };

            document.addEventListener("keydown", keyboardShortcutHandler, true);
        },

        unregisterKeyboardShortcuts: () => {
            if (!keyboardShortcutHandler) {
                return;
            }

            document.removeEventListener("keydown", keyboardShortcutHandler, true);
            keyboardShortcutHandler = null;
        },

        saveEditorSettings: (settings) => {
            window.localStorage.setItem(
                "local-text-editor-settings",
                JSON.stringify(settings));
        },

        loadEditorSettings: () => {
            const value = window.localStorage.getItem("local-text-editor-settings");
            if (!value) {
                return null;
            }

            try {
                const settings = JSON.parse(value);
                const allowedFonts = [
                    "Consolas, 'Courier New', monospace",
                    "'Cascadia Code', Consolas, monospace",
                    "'Courier New', monospace",
                    "Arial, sans-serif",
                    "Tahoma, sans-serif",
                    "Verdana, sans-serif",
                    "Georgia, serif",
                    "'Times New Roman', serif"
                ];
                const allowedSizes = ["10px", "12px", "14px", "16px", "18px", "20px", "24px", "28px"];

                return {
                    fontFamily: allowedFonts.includes(settings.fontFamily)
                        ? settings.fontFamily
                        : allowedFonts[0],
                    fontSize: allowedSizes.includes(settings.fontSize)
                        ? settings.fontSize
                        : "16px",
                    textAlignment: ["left", "center", "right", "justify"].includes(settings.textAlignment)
                        ? settings.textAlignment
                        : "left",
                    wordWrap: settings.wordWrap !== false
                };
            }
            catch {
                return null;
            }
        },

        focusElement: (element) => {
            const target = element && typeof element.focus === "function"
                ? element
                : document.querySelector('.search-panel input[aria-label="Поиск"]');

            if (target && typeof target.focus === "function") {
                target.focus();
            }
        },

        getEditorText: (element) => {
            if (!element) {
                return "";
            }

            return element.innerText.replace(/\r\n/g, "\n");
        },

        setEditorContent: (element, text) => {
            if (!element) {
                return;
            }

            element.replaceChildren();
            const lines = (text ?? "").split("\n");
            lines.forEach((line, index) => {
                element.appendChild(document.createTextNode(line));
                if (index < lines.length - 1) {
                    element.appendChild(document.createElement("br"));
                }
            });
        },

        formatSelection: (element, command, value = null) => {
            if (!element) {
                return false;
            }

            element.focus();
            return document.execCommand(command, false, value);
        },

        selectText: (element, start, length) => {
            const editor = element && typeof element.getBoundingClientRect === "function"
                ? element
                : document.querySelector(".rich-text-editor");
            if (!editor) {
                return;
            }

            const walker = document.createTreeWalker(editor, NodeFilter.SHOW_ALL);
            const nodes = [];
            let current;
            let offset = 0;
            while ((current = walker.nextNode())) {
                if (current.nodeType === Node.TEXT_NODE) {
                    const end = offset + current.nodeValue.length;
                    nodes.push({ node: current, start: offset, end });
                    offset = end;
                }
                else if (current.nodeName === "BR") {
                    offset += 1;
                }
            }

            const startNode = nodes.find(item => start >= item.start && start <= item.end);
            const endPosition = start + length;
            const endNode = nodes.find(item => endPosition >= item.start && endPosition <= item.end);
            if (!startNode || !endNode) {
                return;
            }

            const range = document.createRange();
            range.setStart(startNode.node, start - startNode.start);
            range.setEnd(endNode.node, endPosition - endNode.start);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);

            const editorRect = editor.getBoundingClientRect();
            const selectionRect = range.getBoundingClientRect();
            if (selectionRect.top < editorRect.top || selectionRect.bottom > editorRect.bottom) {
                editor.scrollTop += selectionRect.top - editorRect.top - editorRect.height / 3;
            }
        },

        setBeforeUnloadWarning: (enabled) => {
            if (enabled && !beforeUnloadHandler) {
                beforeUnloadHandler = (event) => {
                    event.preventDefault();
                    event.returnValue = "";
                };

                window.addEventListener("beforeunload", beforeUnloadHandler);
            }
            else if (!enabled && beforeUnloadHandler) {
                window.removeEventListener("beforeunload", beforeUnloadHandler);
                beforeUnloadHandler = null;
            }
        },

        isFileSystemAccessSupported: () =>
            typeof window.showOpenFilePicker === "function",

        hasCurrentFileHandle: () => fileHandle !== null,

        openFile: async () => {
            if (typeof window.showOpenFilePicker === "function") {
                const handles = await window.showOpenFilePicker({
                    multiple: false,
                    types: [
                        {
                            description: "Текстовые файлы",
                            accept: { "text/plain": [".txt", ".log", ".md", ".csv"] }
                        }
                    ]
                });

                fileHandle = handles[0];
                fallbackFile = null;
                const file = await fileHandle.getFile();

                return {
                    name: file.name,
                    text: await file.text()
                };
            }

            return await new Promise((resolve, reject) => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = ".txt,.log,.md,.csv,text/plain";

                input.addEventListener("change", async () => {
                    const file = input.files?.[0];
                    input.remove();

                    if (!file) {
                        reject(new DOMException("Открытие отменено.", "AbortError"));
                        return;
                    }

                    try {
                        fallbackFile = file;
                        fileHandle = null;
                        resolve({ name: file.name, text: await file.text() });
                    }
                    catch (error) {
                        reject(error);
                    }
                });

                document.body.appendChild(input);
                input.click();
            });
        },

        readCurrentFile: async () => {
            if (fallbackFile) {
                return {
                    name: fallbackFile.name,
                    text: await fallbackFile.text()
                };
            }

            if (!fileHandle) {
                throw new Error("Локальный файл ещё не выбран.");
            }

            const file = await fileHandle.getFile();
            return {
                name: file.name,
                text: await file.text()
            };
        },

        saveCurrentFile: async (text) => {
            if (!fileHandle) {
                return false;
            }

            if (!await requestWritePermission()) {
                return false;
            }

            const writable = await fileHandle.createWritable();
            await writable.write(text);
            await writable.close();
            return true;
        },

        saveNewFile: async (suggestedName, text) => {
            if (typeof window.showSaveFilePicker !== "function") {
                return { name: "" };
            }

            fileHandle = await window.showSaveFilePicker({
                suggestedName: suggestedName || "document.txt",
                types: [
                    {
                        description: "Текстовые файлы",
                        accept: { "text/plain": [".txt"] }
                    }
                ]
            });

            const writable = await fileHandle.createWritable();
            await writable.write(text);
            await writable.close();
            fallbackFile = null;
            return { name: fileHandle.name };
        },

        downloadFile: (name, text) => {
            const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = name || "document.txt";
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 0);
        },

        saveCache: (cache) => {
            window.localStorage.setItem(
                "local-text-editor-cache",
                JSON.stringify(cache));
        },

        loadCache: () => {
            const value = window.localStorage.getItem("local-text-editor-cache");
            if (!value) {
                return null;
            }

            try {
                return JSON.parse(value);
            }
            catch {
                throw new Error("Локальный кэш повреждён.");
            }
        },

        clearCache: () => {
            window.localStorage.removeItem("local-text-editor-cache");
        }
    };
})();
