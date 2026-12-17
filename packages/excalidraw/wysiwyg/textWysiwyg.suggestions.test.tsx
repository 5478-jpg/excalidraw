import { KEYS } from "@excalidraw/common";

import { Excalidraw } from "../index";
import { API } from "../tests/helpers/api";
import { Keyboard, Pointer, UI } from "../tests/helpers/ui";
import { getTextEditor, updateTextEditor } from "../tests/queries/dom";
import { fireEvent, render, unmountComponent } from "../tests/test-utils";

const { h } = window;

unmountComponent();

const mouse = new Pointer("mouse");

const getSuggestion = () =>
  document.querySelector<HTMLDivElement>(".excalidraw-wysiwyg-suggestion");

const isShown = () => getSuggestion()?.style.display === "block";

/** a new text, edited, with the given texts already on the canvas */
const editNewText = async (texts: string[]) => {
  API.setElements(
    texts.map((text, index) =>
      API.createElement({ type: "text", text, x: 0, y: index * 50 }),
    ),
  );
  UI.clickTool("text");
  mouse.clickAt(400, 400);
  return getTextEditor();
};

describe("text editor suggestions", () => {
  beforeEach(async () => {
    await render(<Excalidraw handleKeyboardGlobally={true} />);
  });

  it("shows the rest of a word from the canvas after the caret", async () => {
    const editor = await editNewText(["PostgreSQL"]);
    updateTextEditor(editor, "Pos");

    expect(isShown()).toBe(true);
    expect(getSuggestion()!.textContent).toBe("tgreSQL");
    // in the text's own font, faded
    expect(getSuggestion()!.style.font).toBe(editor.style.font);
    expect(getSuggestion()!.style.opacity).toBe("0.4");
    expect(editor.getAttribute("aria-autocomplete")).toBe("inline");
    expect(editor.getAttribute("aria-description")).toBe("PostgreSQL");
  });

  it("takes the suggestion on Tab", async () => {
    const editor = await editNewText(["PostgreSQL"]);
    updateTextEditor(editor, "the pos");

    fireEvent.keyDown(editor, { key: KEYS.TAB });

    expect(editor.value).toBe("the PostgreSQL");
    expect(editor.selectionStart).toBe(14);
    expect(isShown()).toBe(false);
    expect(editor.hasAttribute("aria-description")).toBe(false);

    Keyboard.exitTextEditor(editor);
    expect(h.elements[1].type === "text" && h.elements[1].originalText).toBe(
      "the PostgreSQL",
    );
  });

  it("still indents on Tab without a suggestion", async () => {
    const editor = await editNewText(["PostgreSQL"]);
    updateTextEditor(editor, "Hello");

    expect(isShown()).toBe(false);
    fireEvent.keyDown(editor, { key: KEYS.TAB });

    expect(editor.value).toBe("    Hello");
  });

  it("doesn't take the suggestion on Shift+Tab", async () => {
    const editor = await editNewText(["PostgreSQL"]);
    updateTextEditor(editor, "    Pos");

    fireEvent.keyDown(editor, { key: KEYS.TAB, shiftKey: true });

    expect(editor.value).toBe("Pos");
  });

  it("suggests nothing mid-line, over a selection or while composing", async () => {
    const editor = await editNewText(["PostgreSQL"]);
    updateTextEditor(editor, "Pos now");
    editor.setSelectionRange(3, 3);
    fireEvent.input(editor);
    expect(isShown()).toBe(false);

    updateTextEditor(editor, "Pos");
    expect(isShown()).toBe(true);
    editor.setSelectionRange(0, 3);
    fireEvent.input(editor);
    expect(isShown()).toBe(false);

    editor.setSelectionRange(3, 3);
    fireEvent.compositionStart(editor);
    expect(isShown()).toBe(false);
    fireEvent.compositionEnd(editor);
    expect(isShown()).toBe(true);
  });

  it("suggests nothing on an empty canvas", async () => {
    const editor = await editNewText([]);
    updateTextEditor(editor, "Postgres");

    expect(isShown()).toBe(false);
  });

  it("is gone with the editor", async () => {
    const editor = await editNewText(["PostgreSQL"]);
    updateTextEditor(editor, "Pos");
    expect(getSuggestion()).not.toBe(null);

    Keyboard.exitTextEditor(editor);

    expect(getSuggestion()).toBe(null);
  });
});
