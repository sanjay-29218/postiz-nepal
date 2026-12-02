'use client';

import { FC, useCallback, useMemo, useState } from 'react';
import { ReactTags } from 'react-tag-autocomplete';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import useSWR from 'swr';
import { Input } from '@gitroom/react/form/input';
import { ColorPicker } from '@gitroom/react/form/color.picker';
import { Button } from '@gitroom/react/form/button';
import { uniqBy } from 'lodash';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@gitroom/frontend/components/ui/popover';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { cn } from '@gitroom/frontend/components/ui/utils';
import clsx from 'clsx';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import {
  TagIcon,
  DropdownArrowIcon,
  PlusIcon,
  CheckmarkIcon,
  PencilIcon,
} from '@gitroom/frontend/components/ui/icons';

export const TagsComponent: FC<{
  name: string;
  label: string;
  initial: any[];
  list?: boolean;
  onChange: (event: {
    target: {
      value: any[];
      name: string;
    };
  }) => void;
}> = (props) => {
  const fetch = useFetch();

  const loadTags = useCallback(async () => {
    return (await fetch('/posts/tags')).json();
  }, []);

  const { data, isLoading, mutate } = useSWR('load-tags', loadTags);

  if (isLoading) {
    return null;
  }

  return <TagsComponentInner {...props} allTags={data} mutate={mutate} />;
};

export const TagsComponentInner: FC<{
  name: string;
  label: string;
  initial: any[];
  allTags: any;
  list?: boolean;
  mutate: () => Promise<any>;
  onChange: (event: {
    target: {
      value: any[];
      name: string;
    };
  }) => void;
}> = ({ initial, onChange, name, mutate, allTags: data, list }) => {
  const t = useT();
  const fetch = useFetch();
  const [isOpen, setIsOpen] = useState(false);
  // the list steps aside while one of its tags is edited or deleted in a
  // modal, so it can't stack a second modal, and comes back after
  const [allowClose, setAllowClose] = useState(true);
  const [tagValue, setTagValue] = useState<any[]>(
    (initial?.slice(0) || []).map((p: any) => {
      return data?.tags.find((a: any) => a.name === p.value) || p;
    })
  );
  const modals = useModals();

  const addTag = useCallback(async () => {
    const val: string | undefined = await new Promise((resolve) => {
      modals.openModal({
        title: t('add_new_tag', 'Add New Tag'),
        children: (close) => (
          <ShowModal tag="" close={close} resolve={resolve} />
        ),
      });
    });

    const newValues = await mutate();

    if (!val) {
      return;
    }

    const newTag = newValues.tags.find((p: any) => p.name === val);
    if (newTag) {
      const modify = [...tagValue, newTag];
      setTagValue(modify);
      onChange({
        target: {
          value: modify,
          name,
        },
      });
    }
  }, [tagValue, name, onChange, mutate, modals, t]);

  const toggleTag = useCallback(
    (tag: any) => () => {
      const exists = !!tagValue.find((a) => a.id === tag.id);
      let modify = [];
      if (exists) {
        modify = tagValue.filter((a) => a.id !== tag.id);
      } else {
        modify = [...tagValue, tag];
      }
      setTagValue(modify);
      onChange({
        target: {
          value: modify.map((p: any) => ({
            label: p.name,
            value: p.name,
          })),
          name,
        },
      });
    },
    [tagValue, name, onChange]
  );

  const editTag = useCallback(
    async (tag: any, e: React.MouseEvent) => {
      setAllowClose(false);
      e.stopPropagation();
      try {
        const val: string | undefined = await new Promise((resolve) => {
          modals.openModal({
            title: t('edit_tag', 'Edit Tag'),
            onClose: () => resolve(undefined),
            children: (close) => (
              <ShowModal
                tag={tag.name}
                color={tag.color}
                id={tag.id}
                close={close}
                resolve={resolve}
              />
            ),
          });
        });

        const newValues = await mutate();

        if (val) {
          const updated = newValues.tags.find((p: any) => p.id === tag.id);
          if (updated && tagValue.find((a) => a.id === tag.id)) {
            const modify = tagValue.map((a) => (a.id === tag.id ? updated : a));
            setTagValue(modify);
            onChange({
              target: {
                value: modify.map((p: any) => ({
                  label: p.name,
                  value: p.name,
                })),
                name,
              },
            });
          }
        }
      } finally {
        setTimeout(() => {
          setAllowClose(true);
        }, 500);
      }
    },
    [tagValue, name, onChange, mutate, modals, t]
  );

  const deleteTag = useCallback(
    async (tag: any, e: React.MouseEvent) => {
      setAllowClose(false);
      e.stopPropagation();
      try {
        const confirmed: boolean = await new Promise((resolve) => {
          modals.openModal({
            title: t('delete_tag', 'Delete Tag'),
            onClose: () => resolve(false),
            children: (close) => (
              <ConfirmDeleteModal
                tagName={tag.name}
                close={close}
                resolve={resolve}
              />
            ),
          });
        });

        if (!confirmed) {
          return;
        }

        await fetch(`/posts/tags/${tag.id}`, {
          method: 'DELETE',
        });

        // Remove the tag from current selection if it was selected
        const modify = tagValue.filter((a) => a.id !== tag.id);
        if (modify.length !== tagValue.length) {
          setTagValue(modify);
          onChange({
            target: {
              value: modify.map((p: any) => ({
                label: p.name,
                value: p.name,
              })),
              name,
            },
          });
        }

        await mutate();
      } finally {
        setTimeout(() => {
          setAllowClose(true);
        }, 500);
      }
    },
    [tagValue, name, onChange, mutate, fetch, modals, t]
  );

  if (list) {
    return (
      <div className="flex flex-col gap-[12px]">
        {(data?.tags || []).map((p: any) => (
          <div
            onClick={toggleTag(p)}
            key={p.name}
            className="min-h-[40px] flex gap-[8px] items-center cursor-pointer select-none"
          >
            <div className="flex-1 flex">
              <span
                className="text-[14px] font-[600] text-white px-[12px] pt-[4px] pb-[6px] rounded-[6px] text-shadow-tags break-all"
                style={{ backgroundColor: p.color }}
              >
                {p.name}
              </span>
            </div>
            <Check
              onChange={() => {}}
              value={!!tagValue.find((a) => a.id === p.id)}
            />
          </div>
        ))}
        <div
          onClick={addTag}
          className="cursor-pointer gap-[8px] flex w-full h-[44px] rounded-[8px] px-[16px] justify-center items-center bg-ai text-white select-none"
        >
          <PlusIcon size={20} />
          <div className="text-[15px] font-[600]">
            {t('add_new_tag', 'Add New Tag')}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Popover open={isOpen && allowClose} onOpenChange={setIsOpen}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: 'outline', size: 'lg' }),
          'h-[44px] px-4 text-[15px] font-semibold data-[popup-open]:border-ring data-[popup-open]:bg-accent'
        )}
      >
        <TagIcon />
        <div className="flex gap-[4px]">
          {tagValue.length === 0 ? (
            t('add_new_tag', 'Add New Tag')
          ) : (
            <>
              <div
                className="h-full flex justify-center items-center px-[8px] rounded-[4px]"
                style={{ backgroundColor: tagValue[0].color }}
              >
                <span className="text-shadow-tags text-white">
                  {tagValue[0].name}
                </span>
              </div>
              {tagValue.length > 1 ? <span>+{tagValue.length - 1}</span> : null}
            </>
          )}
        </div>
        <DropdownArrowIcon rotated={isOpen} />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="flex w-[240px] max-h-[360px] flex-col overflow-y-auto p-1"
      >
        {(data?.tags || []).map((p: any) => (
          <div
            onClick={toggleTag(p)}
            key={p.name}
            className="min-h-[36px] py-[6px] px-2 rounded-md flex gap-[8px] items-center group cursor-pointer text-[13px] hover:bg-accent"
          >
            <Check
              onChange={() => {}}
              value={!!tagValue.find((a) => a.id === p.id)}
            />
            <div className="h-full flex items-center flex-1 break-all">
              <span
                className="text-white px-[8px] rounded-[8px] text-shadow-tags"
                style={{ backgroundColor: p.color }}
              >
                {p.name}
              </span>
            </div>
            <div
              onClick={(e) => editTag(p, e)}
              className="ms-auto me-[12px] transition-opacity cursor-pointer opacity-60 hover:opacity-100"
            >
              <PencilIcon size={12} />
            </div>
            {!tagValue.find((a) => a.id === p.id) && (
              <div
                onClick={(e) => deleteTag(p, e)}
                className="transition-opacity cursor-pointer text-destructive text-[14px] font-[600]"
              >
                ×
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={addTag}
          className={cn(buttonVariants({ size: 'sm' }), 'mt-1 w-full')}
        >
          <div>
            <PlusIcon />
          </div>
          <div className="text-[13px] font-[600]">
            {t('add_new_tag', 'Add New Tag')}
          </div>
        </button>
      </PopoverContent>
    </Popover>
  );
};

export const Check: FC<{
  value: boolean;
  onChange: (value: boolean) => void;
}> = ({ value, onChange }) => {
  return (
    <div
      onClick={() => onChange(!value)}
      className={clsx(
        'text-[10px] font-[500] text-center flex border border-input bg-card shadow-sm rounded-[4px] min-w-[18px] min-h-[18px] w-[18px] h-[18px] justify-center items-center transition-colors',
        value && 'bg-primary border-primary text-primary-foreground'
      )}
    >
      {value ? <CheckmarkIcon className="size-2.5" /> : ''}
    </div>
  );
};
export const TagsComponentA: FC<{
  name: string;
  label: string;
  initial: any[];
  onChange: (event: {
    target: {
      value: any[];
      name: string;
    };
  }) => void;
}> = (props) => {
  const { onChange, name, initial } = props;
  const fetch = useFetch();
  const [tagValue, setTagValue] = useState<any[]>(initial?.slice(0) || []);
  const [suggestions, setSuggestions] = useState<string>('');
  const [showModal, setShowModal] = useState<any>(false);
  const loadTags = useCallback(async () => {
    return (await fetch('/posts/tags')).json();
  }, []);
  const { isLoading, data, mutate } = useSWR<{
    tags: {
      name: string;
      color: string;
    }[];
  }>('tags', loadTags, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    revalidateOnMount: true,
    refreshWhenHidden: false,
    refreshWhenOffline: false,
  });
  const onDelete = useCallback(
    (tagIndex: number) => {
      const modify = tagValue.filter((_, i) => i !== tagIndex);
      setTagValue(modify);
      onChange({
        target: {
          value: modify,
          name,
        },
      });
    },
    [tagValue]
  );
  const createNewTag = useCallback(
    async (newTag: any) => {
      const val = await new Promise((resolve) => {
        setShowModal({
          tag: newTag.value,
          resolve,
          close: () => setShowModal(false),
        });
      });
      setShowModal(false);
      mutate();
      return val;
    },
    [mutate]
  );
  const edit = useCallback(
    (tag: any) => async (e: any) => {
      e.stopPropagation();
      e.preventDefault();
      const val = await new Promise((resolve) => {
        setShowModal({
          tag: tag.name,
          color: tag.color,
          id: tag.id,
          resolve,
          close: () => setShowModal(false),
        });
      });
      setShowModal(false);
      mutate();
      const modify = tagValue.map((t) => {
        if (t.label === tag.name) {
          return {
            value: val,
            label: val,
          };
        }
        return t;
      });
      setTagValue(modify);
      onChange({
        target: {
          value: modify,
          name,
        },
      });
    },
    [tagValue, data]
  );
  const onAddition = useCallback(
    async (newTag: any) => {
      if (tagValue.length >= 3) {
        return;
      }
      const getTag = data?.tags?.find((f) => f.name === newTag.label)
        ? newTag.label
        : await createNewTag(newTag);
      const modify = [
        ...tagValue,
        {
          value: getTag,
          label: getTag,
        },
      ];
      setTagValue(modify);
      onChange({
        target: {
          value: modify,
          name,
        },
      });
    },
    [tagValue, data]
  );

  // useEffect(() => {
  //   const settings = getValues()[props.name];
  //   if (settings) {
  //     setTagValue(settings);
  //   }
  // }, []);

  const suggestionsArray = useMemo(() => {
    return uniqBy<{
      label: string;
      value: string;
    }>(
      [
        ...(data?.tags.map((p) => ({
          label: p.name,
          value: p.name,
        })) || []),
        ...tagValue,
        {
          label: suggestions,
          value: suggestions,
        },
      ].filter((f) => f.label),
      (o) => o.label
    );
  }, [suggestions, tagValue]);

  const t = useT();

  if (isLoading) {
    return null;
  }
  return (
    <>
      {showModal && <ShowModal {...showModal} />}
      <div className="flex-1 flex tags-top">
        <ReactTags
          placeholderText={t('add_a_tag', 'Add a tag')}
          suggestions={suggestionsArray}
          selected={tagValue}
          onAdd={onAddition}
          onInput={setSuggestions}
          onDelete={onDelete}
          renderTag={(tag) => {
            const findTag = data?.tags?.find((f) => f.name === tag.tag.label);
            const findIndex = tagValue.findIndex(
              (f) => f.label === tag.tag.label
            );
            return (
              <div
                className={`min-w-[50px] float-left ms-[4px] p-[3px] rounded-sm relative`}
                style={{
                  backgroundColor: findTag?.color,
                }}
              >
                <div
                  className="absolute -top-[5px] start-[10px] text-[12px] text-destructive bg-card px-[3px] rounded-full"
                  onClick={edit(findTag)}
                >
                  {t('edit', 'Edit')}
                </div>
                <div
                  className="absolute -top-[5px] -start-[5px] text-[12px] text-destructive bg-card px-[3px] rounded-full"
                  onClick={() => onDelete(findIndex)}
                >
                  X
                </div>
                <div className="text-white mix-blend-difference">
                  {tag.tag.label}
                </div>
              </div>
            );
          }}
        />
      </div>
    </>
  );
};
const ConfirmDeleteModal: FC<{
  tagName: string;
  close: () => void;
  resolve: (value: boolean) => void;
}> = ({ tagName, close, resolve }) => {
  const t = useT();

  return (
    <div className="flex flex-col gap-[16px]">
      <p className="text-[14px]">
        {t(
          'confirm_delete_tag',
          'Are you sure you want to delete the tag "{{tagName}}"?',
          { tagName }
        )}
      </p>
      <div className="flex gap-[8px] justify-end">
        <Button
          onClick={() => {
            resolve(false);
            close();
          }}
        >
          {t('cancel', 'Cancel')}
        </Button>
        <Button
          onClick={() => {
            resolve(true);
            close();
          }}
          variant="destructive"
        >
          {t('delete', 'Delete')}
        </Button>
      </div>
    </div>
  );
};

const ShowModal: FC<{
  tag: string;
  color?: string;
  id?: string;
  close: () => void;
  resolve: (value: string) => void;
}> = (props) => {
  const t = useT();

  const { close, tag, resolve, color: theColor, id } = props;
  const fetch = useFetch();
  const [color, setColor] = useState<string>(theColor || '#942828');
  const [tagName, setTagName] = useState<string>(tag);
  const save = useCallback(async () => {
    await fetch(id ? `/posts/tags/${id}` : '/posts/tags', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify({
        name: tagName,
        color,
      }),
    });
    resolve(tagName);
    close();
  }, [tagName, color, id]);
  return (
    <div>
      <Input
        name="name"
        disableForm={true}
        label={t('tag_name', 'Name')}
        value={tagName}
        onChange={(e) => setTagName(e.target.value)}
      />
      <ColorPicker
        onChange={(e) => setColor(e.target.value)}
        label={t('label_tag_color', 'Tag Color')}
        name="color"
        value={color}
        enabled={true}
        canBeCancelled={false}
      />
      <Button onClick={save} className="mt-[16px]">
        {t('save', 'Save')}
      </Button>
    </div>
  );
};
