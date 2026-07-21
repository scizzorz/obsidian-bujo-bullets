import BuJoPlugin, { AVAILABLE_BULLETS_TYPES } from "src";
import { isBulletText, updateBulletType } from "src/core/bullet-utils";

const SORT_ORDER = ['o', ' ', '/', 'x', '<', '>', '-']

function getBulletCharacter(line: string): string {
  const match = line.match(/- \[(.)?\]/)
  return match ? (match[1] ?? ' ') : ''
}

function getBulletText(line: string): string {
  const match = line.match(/- \[.?\]\s*(.*)/)
  return match ? match[1].trim() : line.trim()
}

export class CommandHandler {
  private plugin: BuJoPlugin;

  constructor(plugin: BuJoPlugin) {
    this.plugin = plugin;
    this.setup();
  }

  setup() {
    AVAILABLE_BULLETS_TYPES.forEach(({ name, character, icon }) => {
      this.plugin.addCommand({
        id: `change-bullet-to-${character.toLowerCase()}`,
        name: `Change bullet to ${name}`,
        icon,
        editorCheckCallback: (checking, editor, view) => {
          const cursor = editor.getCursor()
          const line = editor.getLine(cursor.line)
          const isBullet = isBulletText(line)

          if (isBullet) {
            if (!checking) {
              const newType = AVAILABLE_BULLETS_TYPES.find(
                (type) => type.character === character
              )

              if (!newType) {
                console.error(`Type ${character} not found`)
                return false
              }

              const newText = updateBulletType(line, newType)
              editor.setLine(cursor.line, newText)
            }

            return true
          }

          return false;
        },
      });
    });

    this.plugin.addCommand({
      id: 'sort-bullets',
      name: 'Sort bullets',
      icon: 'square-chart-gantt',
      editorCheckCallback: (checking, editor) => {
        const cursor = editor.getCursor()
        const isBullet = isBulletText(editor.getLine(cursor.line))

        if (isBullet) {
          if (!checking) {
            const lineCount = editor.lineCount()

            let start = cursor.line
            let end = cursor.line

            while (start > 0 && isBulletText(editor.getLine(start - 1))) start--
            while (end < lineCount - 1 && isBulletText(editor.getLine(end + 1))) end++

            const lines: string[] = []
            for (let i = start; i <= end; i++) lines.push(editor.getLine(i))

            const sorted = [...lines].sort((a, b) => {
              const ai = SORT_ORDER.indexOf(getBulletCharacter(a))
              const bi = SORT_ORDER.indexOf(getBulletCharacter(b))
              const categoryDiff = (ai === -1 ? Infinity : ai) - (bi === -1 ? Infinity : bi)
              if (categoryDiff !== 0) return categoryDiff
              return getBulletText(a).localeCompare(getBulletText(b))
            })

            for (let i = start; i <= end; i++) editor.setLine(i, sorted[i - start])
          }

          return true
        }

        return false
      }
    })
  }
}
