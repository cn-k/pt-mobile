import { Chip, Segmented, Txt, Wrap } from './ui';

/** admin: kurum yöneticisi (bütün şubeler); değilse yalnızca `gymIds`. */
export type ManagerAccess = { admin: boolean; gymIds: string[] };

/** Yöneticinin seviyesi ve şube yöneticisiyse şubeleri. */
export function ManagerAccessPicker({
  branches,
  value,
  onChange,
  disabled,
}: {
  branches: { id: string; name: string }[];
  value: ManagerAccess;
  onChange: (value: ManagerAccess) => void;
  disabled?: boolean;
}) {
  const { admin, gymIds } = value;
  return (
    <>
      <Segmented
        options={[
          { key: 'branch', label: 'Şube yöneticisi' },
          { key: 'admin', label: 'Kurum yöneticisi' },
        ]}
        value={admin ? 'admin' : 'branch'}
        onChange={(key) => !disabled && onChange({ admin: key === 'admin', gymIds })}
      />
      {admin ? (
        <Txt muted size={14}>
          Bütün şubeleri yönetir, şube açar ve kapatır, yönetici ekler ve çıkarır.
        </Txt>
      ) : (
        <>
          <Txt size={14}>Hangi şubeleri yönetecek?</Txt>
          <Wrap>
            {branches.map((b) => {
              const selected = gymIds.includes(b.id);
              return (
                <Chip
                  key={b.id}
                  label={b.name}
                  selected={selected}
                  disabled={disabled}
                  onPress={() => onChange({ admin, gymIds: selected ? gymIds.filter((x) => x !== b.id) : [...gymIds, b.id] })}
                />
              );
            })}
          </Wrap>
        </>
      )}
    </>
  );
}
