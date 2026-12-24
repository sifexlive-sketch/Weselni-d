import React, { useCallback, useEffect, useState } from 'react';
import { Heart, MessageCircle, Send, Trash2, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  ROLE_LABELS,
  type CommunityComment,
  type CommunityGroup,
  type CommunityPost,
  type UserProfile,
} from '../../types';

interface CommunityViewProps {
  user: UserProfile | null;
  onGoAuth: () => void;
  onToast: (msg: string) => void;
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  user,
  onGoAuth,
  onToast,
}) => {
  const [tab, setTab] = useState<'posts' | 'groups' | 'dm'>('posts');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postText, setPostText] = useState('');
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommunityComment[]>>({});
  const [commentInput, setCommentInput] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});

  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [activeGroup, setActiveGroup] = useState<CommunityGroup | null>(null);
  const [groupMessages, setGroupMessages] = useState<Array<{ id: string; user_id: string; body: string; created_at: string }>>([]);
  const [groupMsgText, setGroupMsgText] = useState('');

  const [memberQuery, setMemberQuery] = useState('');
  const [members, setMembers] = useState<UserProfile[]>([]);

  const loadPosts = useCallback(async () => {
    const { data, error } = await supabase
      .from('community_posts')
      .select('id, author_id, body, created_at')
      .order('created_at', { ascending: false })
      .limit(40);
    if (error) return;
    const rows = (data ?? []) as CommunityPost[];
    const ids = [...new Set(rows.map((r) => r.author_id))];
    const namesMap: Record<string, { full_name: string; role: UserProfile['role'] }> = {};
    if (ids.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('id', ids);
      (profs ?? []).forEach((p: { id: string; full_name: string; role: UserProfile['role'] }) => {
        namesMap[p.id] = p;
      });
    }
    setPosts(
      rows.map((r) => ({
        ...r,
        author_name: namesMap[r.author_id]?.full_name || 'عضو Weselni dz',
        author_role: namesMap[r.author_id]?.role || 'customer',
      }))
    );
  }, []);

  const loadGroups = useCallback(async () => {
    const { data } = await supabase
      .from('community_groups')
      .select('*')
      .order('created_at', { ascending: false });
    setGroups((data as CommunityGroup[]) ?? []);
  }, []);

  useEffect(() => {
    if (!user) return;
    if (tab === 'posts') void loadPosts();
    if (tab === 'groups') void loadGroups();
  }, [user, tab, loadPosts, loadGroups]);

  if (!user) {
    return (
      <div className="glass-card flex flex-col items-center justify-center px-6 py-20 text-center">
        <Users className="mb-3 h-10 w-10 text-[var(--dsae-accent)]" />
        <h2 className="text-lg font-bold text-[var(--dsae-text)]">
          مجتمع Weselni dz الجزائري
        </h2>
        <p className="mt-1.5 max-w-sm text-xs text-[var(--dsae-muted)]">
          سجّل الدخول للتفاعل مع الزبائن والسائقين وأصحاب المتاجر عبر المنشورات والمجموعات والرسائل.
        </p>
        <button type="button" onClick={onGoAuth} className="btn-accent mt-5">
          تسجيل الدخول
        </button>
      </div>
    );
  }

  const handleCreatePost = async () => {
    if (!postText.trim()) return;
    const { error } = await supabase.from('community_posts').insert({
      author_id: user.id,
      body: postText.trim(),
    });
    if (error) {
      onToast(error.message);
      return;
    }
    setPostText('');
    onToast('تم نشر مشاركتك.');
    void loadPosts();
  };

  const handleLike = async (postId: string) => {
    const { error } = await supabase.from('community_likes').insert({
      post_id: postId,
      user_id: user.id,
    });
    if (error && error.code !== '23505') onToast(error.message);
    else onToast('تم تسجيل الإعجاب.');
  };

  const handleToggleComments = async (postId: string) => {
    const next = !openComments[postId];
    setOpenComments((p) => ({ ...p, [postId]: next }));
    if (next) {
      const { data } = await supabase
        .from('community_comments')
        .select('id, post_id, author_id, body, created_at')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      setCommentsByPost((p) => ({ ...p, [postId]: (data as CommunityComment[]) ?? [] }));
    }
  };

  const handleSendComment = async (postId: string) => {
    const body = (commentInput[postId] ?? '').trim();
    if (!body) return;
    const { error } = await supabase.from('community_comments').insert({
      post_id: postId,
      author_id: user.id,
      body,
    });
    if (error) {
      onToast(error.message);
      return;
    }
    setCommentInput((p) => ({ ...p, [postId]: '' }));
    const { data } = await supabase
      .from('community_comments')
      .select('id, post_id, author_id, body, created_at')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    setCommentsByPost((p) => ({ ...p, [postId]: (data as CommunityComment[]) ?? [] }));
  };

  const handleDeletePost = async (postId: string) => {
    const { error } = await supabase.from('community_posts').delete().eq('id', postId);
    if (error) onToast(error.message);
    else void loadPosts();
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return;
    const { data, error } = await supabase
      .from('community_groups')
      .insert({
        name: newGroupName.trim(),
        description: newGroupDesc.trim(),
        created_by: user.id,
      })
      .select('*')
      .single();
    if (error) {
      onToast(error.message);
      return;
    }
    setNewGroupName('');
    setNewGroupDesc('');
    setActiveGroup(data as CommunityGroup);
    void loadGroups();
  };

  const handleOpenGroup = async (group: CommunityGroup) => {
    setActiveGroup(group);
    const { data } = await supabase
      .from('community_group_messages')
      .select('*')
      .eq('group_id', group.id)
      .order('created_at', { ascending: true })
      .limit(100);
    setGroupMessages(data ?? []);
  };

  const handleSendGroupMessage = async () => {
    if (!activeGroup || !groupMsgText.trim()) return;
    const { error } = await supabase.from('community_group_messages').insert({
      group_id: activeGroup.id,
      user_id: user.id,
      body: groupMsgText.trim(),
    });
    if (error) {
      onToast(error.message);
      return;
    }
    setGroupMsgText('');
    void handleOpenGroup(activeGroup);
  };

  const handleSearchMembers = async () => {
    const q = memberQuery.trim();
    if (q.length < 2) return;
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, role, wilaya, phone, status, email, commune, address')
      .or(`full_name.ilike.%${q}%,wilaya.ilike.%${q}%`)
      .limit(20);
    setMembers((data as UserProfile[]) ?? []);
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-6">
        <h1 className="text-2xl font-black text-[var(--dsae-text)]">
          مجتمع Weselni dz
        </h1>
        <p className="mt-1 text-xs text-[var(--dsae-muted)]">
          مساحة تواصل مباشرة بين الزبائن والموصّلين وأصحاب المتاجر
        </p>

        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/55 p-1 text-xs font-bold">
          {(
            [
              ['posts', 'المنشورات'],
              ['groups', 'المجموعات'],
              ['dm', 'الأعضاء والمراسلة'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setActiveGroup(null);
              }}
              className={`min-h-[40px] rounded-lg transition ${
                tab === id
                  ? 'bg-[var(--dsae-accent)] text-[var(--dsae-accent-ink)]'
                  : 'text-[var(--dsae-muted)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'posts' && (
        <div className="space-y-4">
          <div className="glass-card space-y-3 p-5">
            <textarea
              rows={3}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder="شارك خبراً أو طلباً أو تجربة مع مجتمع Weselni dz…"
              className="glass-input"
            />
            <button type="button" onClick={() => void handleCreatePost()} className="btn-accent text-xs">
              <Send className="h-4 w-4" />
              نشر
            </button>
          </div>

          {posts.length === 0 ? (
            <div className="glass-card p-10 text-center text-xs text-[var(--dsae-muted)]">
              لا توجد منشورات بعد. كن أول من يشارك!
            </div>
          ) : (
            posts.map((post) => (
              <article key={post.id} className="glass-card space-y-3 p-5">
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-[var(--dsae-text)]">{post.author_name}</span>
                    <span className="mx-1.5 text-[var(--dsae-muted)]">·</span>
                    <span className="text-[var(--dsae-accent)]">
                      {ROLE_LABELS[post.author_role ?? 'customer']}
                    </span>
                  </div>
                  <span className="tabular-nums text-[var(--dsae-muted)]">
                    {new Date(post.created_at).toLocaleString('ar-DZ')}
                  </span>
                </div>

                <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--dsae-text)]">
                  {post.body}
                </p>

                <div className="flex items-center gap-4 border-t border-[var(--dsae-line)] pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleLike(post.id)}
                    className="inline-flex items-center gap-1.5 font-bold text-[var(--dsae-muted)] hover:text-[var(--dsae-accent)]"
                  >
                    <Heart className="h-4 w-4" /> إعجاب
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleComments(post.id)}
                    className="inline-flex items-center gap-1.5 font-bold text-[var(--dsae-muted)] hover:text-[var(--dsae-accent)]"
                  >
                    <MessageCircle className="h-4 w-4" /> التعليقات
                  </button>
                  {post.author_id === user.id && (
                    <button
                      type="button"
                      onClick={() => void handleDeletePost(post.id)}
                      className="mr-auto inline-flex items-center gap-1 text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> حذف
                    </button>
                  )}
                </div>

                {openComments[post.id] && (
                  <div className="space-y-2 border-t border-[var(--dsae-line)] pt-3">
                    {(commentsByPost[post.id] ?? []).map((c) => (
                      <div key={c.id} className="rounded-xl bg-[var(--dsae-bg)]/50 px-3 py-2 text-xs">
                        {c.body}
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input
                        value={commentInput[post.id] ?? ''}
                        onChange={(e) =>
                          setCommentInput((p) => ({ ...p, [post.id]: e.target.value }))
                        }
                        placeholder="اكتب تعليقاً…"
                        className="glass-input"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSendComment(post.id)}
                        className="btn-accent !min-h-[42px] text-xs shrink-0"
                      >
                        إرسال
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'groups' && (
        <div className="space-y-4">
          {activeGroup ? (
            <div className="glass-card space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[var(--dsae-text)]">
                  {activeGroup.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveGroup(null)}
                  className="btn-ghost !min-h-[36px] text-xs"
                >
                  رجوع للمجموعات
                </button>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-[var(--dsae-bg)]/45 p-3">
                {groupMessages.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--dsae-muted)]">
                    ابدأ المحادثة في المجموعة.
                  </p>
                ) : (
                  groupMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs ${
                        m.user_id === user.id
                          ? 'mr-auto bg-[var(--dsae-accent-soft)] border border-[var(--dsae-line-strong)]'
                          : 'bg-[var(--dsae-panel)] border border-[var(--dsae-line)]'
                      }`}
                    >
                      <p className="text-[var(--dsae-text)]">{m.body}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="flex gap-2">
                <input
                  value={groupMsgText}
                  onChange={(e) => setGroupMsgText(e.target.value)}
                  placeholder="اكتب رسالة…"
                  className="glass-input"
                />
                <button
                  type="button"
                  onClick={() => void handleSendGroupMessage()}
                  className="btn-accent shrink-0 text-xs"
                >
                  إرسال
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="glass-card space-y-3 p-5">
                <h2 className="text-sm font-bold text-[var(--dsae-text)]">إنشاء مجموعة عامة</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="اسم المجموعة"
                    className="glass-input"
                  />
                  <input
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value)}
                    placeholder="وصف مختصر"
                    className="glass-input"
                  />
                </div>
                <button type="button" onClick={() => void handleCreateGroup()} className="btn-accent text-xs">
                  إنشاء المجموعة
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {groups.map((g) => (
                  <div key={g.id} className="glass-card flex flex-col justify-between p-5">
                    <div>
                      <h3 className="text-base font-bold text-[var(--dsae-text)]">{g.name}</h3>
                      <p className="mt-1 text-xs text-[var(--dsae-muted)]">{g.description || 'مجموعة عامة'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenGroup(g)}
                      className="btn-ghost mt-4 w-full text-xs"
                    >
                      دخول المحادثة
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'dm' && (
        <div className="glass-card space-y-4 p-5">
          <h2 className="text-sm font-bold text-[var(--dsae-text)]">
            البحث عن أعضاء للتواصل
          </h2>
          <div className="flex gap-2">
            <input
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              placeholder="ابحث بالاسم أو الولاية…"
              className="glass-input"
            />
            <button type="button" onClick={() => void handleSearchMembers()} className="btn-accent shrink-0 text-xs">
              بحث
            </button>
          </div>
          <div className="space-y-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[var(--dsae-text)]">{m.full_name}</p>
                  <p className="text-[var(--dsae-muted)]">
                    {ROLE_LABELS[m.role]} · {m.wilaya}
                  </p>
                </div>
                {m.phone && (
                  <a href={`tel:${m.phone}`} className="btn-ghost !min-h-[36px] text-xs">
                    اتصال
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
