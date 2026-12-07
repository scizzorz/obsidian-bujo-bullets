import BuJoPlugin, { AVAILABLE_BULLETS_TYPES } from "src";
import { isBulletText, updateBulletType } from "src/core/bullet-utils";
import { Notice } from "obsidian";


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
        editorCallback: (editor) => {
          const cursor = editor.getCursor()
          const line = editor.getLine(cursor.line)

          const newType = AVAILABLE_BULLETS_TYPES.find(
            (type) => type.character === character
          )

          if (!newType) {
            console.error(`Type ${character} not found`)
            return
          }

          let lineToProcess = line
          if (!isBulletText(line)) {
            // Convert plain list items (-, *, +) to tasks rather than nesting the marker
            const [, leading, content] = line.match(/^(\s*)(?:[-*+]\s+)?(.*)$/) ?? ['', '', line]
            lineToProcess = `${leading}- [ ] ${content}`
          }

          const newText = updateBulletType(lineToProcess, newType)
          editor.setLine(cursor.line, newText)
        },
      });
    });

    this.plugin.addCommand({
      id: 'migrate-bullets',
      name: 'Migrate bullets from previous daily note',
      icon: 'calendar-sync',
      callback: async () => {
        const { vault, workspace } = this.plugin.app
        const internalPlugins = (this.plugin.app as any).internalPlugins
        const dailyNotesInstance = internalPlugins?.plugins?.['daily-notes']?.instance
        const format: string = dailyNotesInstance?.options?.format || 'YYYY-MM-DD'
        const folder: string = (dailyNotesInstance?.options?.folder?.trim() || '').replace(/\/$/, '')

        const activeFile = workspace.getActiveFile()
        if (!activeFile) {
          new Notice('No active note found')
          return
        }

        const allFiles = vault.getMarkdownFiles()
        const dailyFiles = folder
          ? allFiles.filter(f => f.path.startsWith(folder + '/'))
          : allFiles

        const activeMoment = (window as any).moment(activeFile.basename, format, true)
        if (!activeMoment.isValid() || !dailyFiles.some(f => f.path === activeFile.path)) {
          new Notice('Active note is not a daily note')
          return
        }

        const prevFile = dailyFiles
          .map(f => ({ file: f, m: (window as any).moment(f.basename, format, true) }))
          .filter(({ m }) => m.isValid() && m.isBefore(activeMoment, 'day'))
          .sort((a, b) => b.m.valueOf() - a.m.valueOf())[0]?.file

        if (!prevFile) {
          new Notice('No previous daily note found')
          return
        }

        const prevContent = await vault.read(prevFile)
        const migrateLines = prevContent
          .split('\n')
          .filter(line => { const c = getBulletCharacter(line); return c === '>' || c === '-' || c === ' ' })
          .map(line => getBulletCharacter(line) === '>' ? line.replace('[>]', '[ ]') : line)

        if (migrateLines.length === 0) {
          new Notice(`No bullets to migrate from ${prevFile.basename}`)
          return
        }

        await vault.process(activeFile, (data) => {
          return data.trimEnd() + migrateLines.join('\n')
        })

        new Notice(`Migrated ${migrateLines.length} bullet${migrateLines.length === 1 ? '' : 's'} from ${prevFile.basename}`)
      }
    })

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
              const ac = getBulletCharacter(a).charCodeAt(0)
              const bc = getBulletCharacter(b).charCodeAt(0)
              const categoryDiff = ac - bc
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
