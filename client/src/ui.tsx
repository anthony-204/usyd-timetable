// Adapted shadcn/ui primitives. See public/shadcn.txt.
import * as Dialog from '@radix-ui/react-dialog';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import * as Switch from '@radix-ui/react-switch';
import * as Tooltip from '@radix-ui/react-tooltip';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, X } from 'lucide-react';
import { type ButtonHTMLAttributes, forwardRef, type ReactNode } from 'react';

import { palette } from './model';

const variants = cva('btn', {
  variants: {
    variant: { primary: 'primary', outline: 'outline', ghost: 'ghost', danger: 'danger' },
    size: { icon: 'icon', default: 'normal', sm: 'small' },
  },
  defaultVariants: { variant: 'ghost', size: 'default' },
});
type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variants>;
export const Button = forwardRef<HTMLButtonElement, Props>(({ className, variant, size, ...props }, ref) => (
  <button type="button" className={variants({ variant, size, className })} ref={ref} {...props} />
));
Button.displayName = 'Button';
export function Icon({ label, ...props }: Props & { label: string }) {
  return <Button size="icon" title={label} aria-label={label} {...props} />;
}
export function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content aria-describedby={undefined} className={drawer ? 'dialog drawer' : 'dialog'}>
          <div className="dialog-title">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Menu({
  trigger,
  children,
  align = 'end',
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
}) {
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger asChild>{trigger}</Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align={align} sideOffset={6} collisionPadding={8} className="menu">
          {children}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
export const Item = Dropdown.Item;
export const Line = Dropdown.Separator;
export function Toggle({ label, value, set }: { label: string; value: boolean; set: (v: boolean) => void }) {
  return (
    <label className="toggle">
      {label}
      <Switch.Root checked={value} onCheckedChange={set} className="switch">
        <Switch.Thumb />
      </Switch.Root>
    </label>
  );
}
export const Tooltips = Tooltip.Provider;
export function Tip({ children, info }: { children: ReactNode; info: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="top" sideOffset={6} collisionPadding={10} className="tip">
          {info}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function Colours({ current, set }: { current: string; set: (c: string) => void }) {
  return (
    <div className="swatches">
      {palette.map((c, i) => (
        <button
          type="button"
          key={c}
          style={{ background: c }}
          aria-pressed={current === c}
          aria-label={'Choose ' + ['blue', 'purple', 'green', 'orange', 'pink', 'cyan', 'indigo', 'gold'][i]}
          onClick={() => set(c)}
        >
          {current === c && <Check />}
        </button>
      ))}
      <input
        type="color"
        title="Custom colour"
        aria-label="Custom colour"
        value={current}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
