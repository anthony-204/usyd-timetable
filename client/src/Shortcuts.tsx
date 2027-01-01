import { Modal } from './ui';

export function Shortcuts({ close }: { close: () => void }) {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const mod = mac ? '⌘' : 'Ctrl';
  const keys = [
    ['Search units', '/'],
    ['Show keyboard shortcuts', '?'],
    ['Close or cancel preview', 'Esc'],
    ['Undo', mod, 'Z'],
    ['Redo', mod, 'Shift', 'Z'],
    ...(!mac ? [['Redo', 'Ctrl', 'Y']] : []),
    ['Add a plan', mod, 'Enter'],
    ['Delete secondary plan', mod, 'Shift', 'X'],
  ];
  return (
    <Modal title="Keyboard shortcuts" close={close}>
      <dl className="shortcuts">
        {keys.map(([label, ...combo]) => (
          <div key={combo.join()}>
            <dt>{label}</dt>
            <dd>
              {combo.map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
