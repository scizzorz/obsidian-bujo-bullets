import BuJoPlugin, { AVAILABLE_BULLETS_TYPES } from "src";
import { isBulletText, updateBulletType } from "src/core/bullet-utils";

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
  }
}