'use strict';
const STR = {
  en: {
    app: 'Sada', home: 'Home', explore: 'Explore', reels: 'Reels', profile: 'Profile', post: 'Post', story: 'Story', create: 'Create', notifs: 'Notifications', messages: 'Messages', settings: 'Settings', search: 'Search',
    back: 'Back', next: 'Next', start: 'Start', done: 'Done', save: 'Save', cancel: 'Cancel', del: 'Delete', edit: 'Edit', share: 'Share', send: 'Send', remove: 'Remove', confirm: 'Confirm', copy: 'Copy', play: 'Play', undo: 'Undo', more: 'more', new: 'New', on: 'On', off: 'Off', loading: 'Loading…', gotIt: 'Got it',
    you: 'You', now: 'now', m: 'm', h: 'h', d: 'd', justNow: 'Just now', minAgo: '{n} minutes ago', hAgo: '{n} hours ago', dAgo: '{n} days ago',
    activeNow: 'Active now', activeAgo: 'Active {n} ago',
    // feed
    yourStory: 'Your story', suggested: 'Suggested for you', suggestedForYou: 'Suggested for you', seeAll: 'See all', followsYou: 'Follows you', follow: 'Follow', followBack: 'Follow back', following: 'Following', unfollow: 'Unfollow', unfollowQ: 'Unfollow @{h}?',
    caughtUp: "You're all caught up", caughtSub: "You've seen all new posts from the past 2 days.", olderPosts: 'Older posts', noMoreKey: 'Add your OpenRouter key to keep getting new posts.', addKey: 'Add key',
    welcomeFeed: 'Welcome to Sada', welcomeFeedSub: 'Posts from the people you follow show up here.', refresh: 'New posts', posting: 'Posting…', posted: 'Your post is shared', favorites: 'Favorites', noFavs: 'Add accounts to Favorites from the ••• menu on their posts.',
    likedBy: 'Liked by', and: 'and', others: 'others', other1: 'other', othersLc: 'others', post1Lc: 'post', minAgo1: '1 minute ago', hAgo1: '1 hour ago', dAgo1: '1 day ago', viewReplies1: 'View 1 more reply', likesT: 'Likes', likes: 'likes', like1: 'like', beFirst: 'Be the first to like this', viewAll: 'View all {n} comments', typing: 'typing…',
    savedToast: 'Saved', removedSaved: 'Removed from saved', postHidden: "Got it. You'll see fewer posts like this.", copied: 'Copied',
    // post menu
    unsave: 'Unsave', copyLink: 'Copy link', addFav: 'Add to favorites', removeFav: 'Remove from favorites', addedFav: 'Added to favorites', removedFav: 'Removed from favorites', aboutAccount: 'About this account', notInterested: 'Not interested', copyCaption: 'Copy caption', report: 'Report', thanksReport: 'Thanks for letting us know',
    saveToColl: 'Save to collection', saveTo: 'Save to', newCollection: 'New collection', collName: 'Collection name', collMade: 'Collection created', savedToColl: 'Saved to {c}', allPosts: 'All posts', collEmpty: 'Start saving', collEmptySub: 'Save photos and videos to this collection.', rename: 'Rename', deleteColl: 'Delete collection', deleteCollQ: 'Delete collection?', deleteCollSub: 'The posts stay in your saved items.',
    quickReactions: 'Quick reactions',
    closeFriends: 'Close friends', cfHint: 'Only people on your list can see stories you share with Close friends. Nobody is told when you add or remove them.', cfPickFirst: 'Pick your close friends first', cfShared: 'Shared with Close friends', people: 'people',
    pinToProfile: 'Pin to your profile', unpin: 'Unpin from profile', pinned: 'Pinned to your profile', unpinned: 'Unpinned', mute: 'Mute', unmute: 'Unmute', mutedT: "You won't see {u}'s posts or stories. They won't know.", unmutedT: 'Unmuted {u}',
    archiveIt: 'Archive', showOnProfile: 'Show on profile', archived: 'Archived', restored: 'Back on your profile', hideLikeCount: 'Hide like count', unhideLikes: 'Unhide like count', turnOffComments: 'Turn off commenting', turnOnComments: 'Turn on commenting', editCaption: 'Edit caption',
    confirmDeletePost: 'Delete post?', deletePostSub: "You won't be able to get it back.", aboutText: 'Information about accounts on Sada.', dateJoined: 'Date joined', accountBased: 'Account based in', verified: 'Verified', verifiedHint: 'A well-known account', aiCharacter: 'AI character', aiCharacterHint: 'Everyone on Sada except you is an AI character.',
    addCommentShort: 'Add a comment…', viewInsights: 'View insights', insights: 'Post insights', accountsReached: 'Accounts reached', followersLc: 'Followers', nonFollowers: 'Non-followers', profileVisits: 'Profile visits', follows: 'Follows',
    // share
    writeMessage: 'Write a message…', sendSeparately: 'Send separately', addToStory: 'Add to story', shareTo: 'Share to…', sent: 'Sent', storyShared: 'Added to your story',
    // comments
    comments: 'Comments', commentsT: 'Comments', reply: 'Reply', author: 'Author', noComments: 'No comments yet', startConvo: 'Start the conversation.', hideReplies: 'Hide replies', viewReplies: 'View {n} more replies', someoneTyping: 'Someone is typing a comment…',
    addComment: 'Add a comment for {h}…', writeReply: 'Add a reply…', replyingTo: 'Replying to', postBtn: 'Post', deleteComment: 'Delete comment?',
    // explore / search
    t_all: 'For you', t_art: 'Art', t_travel: 'Travel', t_fitness: 'Fitness', t_food: 'Food', t_fashion: 'Style', t_books: 'Books', t_music: 'Music', t_gaming: 'Gaming', t_nature: 'Nature', t_study: 'Study', t_fun: 'Fun',
    nothingHere: 'Nothing here yet', exploreEmpty: 'Pull new posts on Home and they show up here.', accounts: 'Accounts', tags: 'Tags', places: 'Places', recent: 'Recent', clearAll: 'Clear all', noResults: 'No results', postsLc: 'posts', top: 'Top', recentT: 'Recent', discoverPeople: 'Discover people',
    // reels
    originalAudio: 'Original audio', noReels: 'No reels yet', noReelsSub: 'Photo posts from characters play here.', voiceOn: 'Voice captions on', voiceOff: 'Voice captions off', reelSound: 'Sound',
    // profile
    posts: 'Posts', followers: 'followers', followingCount: 'following', message: 'Message', editProfile: 'Edit profile', shareProfile: 'Share profile', followedBy: 'Followed by', noPostsYet: 'No posts yet', noTagged: 'No photos of her yet', tagged: 'Tagged', saved: 'Saved', likedPosts: 'Liked posts',
    shareFirst: 'Share photos', shareFirstSub: 'When you share photos, they will appear on your profile.', shareFirstBtn: 'Share your first photo', noSaved: 'Save', noSavedSub: 'Save photos you want to see again. Only you can see what you saved.',
    noTaggedMe: 'Photos of you', noTaggedMeSub: 'When people tag you in photos, they will appear here.', highlights: 'Highlights', nobodyYet: 'Nobody here yet', andMore: 'and {n} more', removeFollower: 'Remove follower', removeFollowerQ: 'Remove follower?', removeFollowerSub: "We won't tell them they were removed.",
    copyProfileUrl: 'Copy profile URL', sendMessage: 'Send message', deleteChar: 'Delete character', confirmDeleteChar: 'Delete this character and all her posts?', storyHighlight: 'Story highlight', highlight: 'Highlight', addToHighlight: 'Add to highlight', highlightName: 'Highlight name', addedHighlight: 'Added to highlight', emptyHighlight: 'This highlight is empty', needStoriesFirst: 'Share a story first, then add it to a highlight.', pickStoryHint: 'Open a story and tap Highlight.',
    // notifications
    today: 'Today', thisWeek: 'This week', thisMonth: 'This month', earlier: 'Earlier', followRequests: 'Follow requests', noRequests: 'No follow requests', noNotifs: 'Activity on your posts', noNotifsSub: 'When someone likes or comments on your posts, you’ll see it here.',
    nLiked: 'liked your post.', nCommented: 'commented', nReplied: 'replied to your comment', nFollowed: 'started following you.', nRequested: 'requested to follow you.', nMessaged: 'sent you a message', nLikedComment: 'liked your comment', nStoryLike: 'liked your story.', nMentioned: 'mentioned you',
    // dms
    noMsgs: 'No messages yet', noMsgsSub: 'Start chatting with anyone you follow.', newMessage: 'New message', yourNote: 'Your note', noteAdd: 'Note…', noteAsk: 'Share a short note (60 characters)', noteShared: 'Note shared',
    typeMsg: 'Message…', photo: 'Photo', seen: 'Seen', youSentPhoto: 'You sent a photo', sentPhoto: 'Sent a photo', sentVoice: 'Sent a voice message', youSharedPost: 'You shared a post', sharedPost: 'Shared a post', youRepliedStory: 'You replied to their story', repliedStory: 'Replied to your story', youPrefix: 'You:',
    seeTranscript: 'See transcription', postUnavailable: 'Post unavailable', repliedYourStory: 'Replied to your story', youRepliedYourStory: 'You replied to your story', youRepliedTheirStory: 'You replied to their story', youRepliedTo: 'You replied', repliedToYou: 'Replied to you', replyingYou: 'Replying to yourself',
    youFollowEachOther: 'You follow each other on Sada', viewProfile: 'View profile', unsend: 'Unsend',
    // stories
    activity: 'Activity', viewers: 'viewers', noViewers: 'No viewers yet', viewPost: 'View post', deleteStory: 'Delete story?',
    // create
    newPost: 'New post', newStory: 'Add to story', postU: 'POST', storyU: 'STORY', choosePhotos: 'Choose photos', upTo10: 'Up to 10 photos in one post', storyHint: 'Pick a photo for your story', gallery: 'Gallery', aiPhoto: 'AI photo', textPost: 'Text', original: 'Original',
    aiPhotoHint: 'Describe a photo and it is made for you (free, takes about 20 seconds).', aiPhotoPh: 'e.g. a cozy cafe table with a latte and a book by the window', aiIdeas: 'sunset over the sea|my desk with coffee and a laptop|a plate of fresh pancakes|a rainy city street at night|mountains and a lake|cute kitten on a sofa',
    generate: 'Generate', generatingImg: 'Making your photo…', useThis: 'Use this photo', whatsNew: "What's on your mind?", writeSomething: 'Write something first', writeCaption: 'Write a caption…', tagPeople: 'Tag people', addLocation: 'Add location', alsoStory: 'Also share to your story',
    saveDraftQ: 'Save as draft?', saveDraftSub: 'You can finish this post later from Drafts.', saveDraft: 'Save draft', keepEditing: 'Keep editing', draftSaved: 'Saved to drafts', drafts: 'Drafts', delDraftQ: 'Delete this draft?',
    discardQ: 'Discard post?', discardSub: 'If you leave, your edits won’t be saved.', discard: 'Discard', typeSomething: 'Type something…',
    f_normal: 'Normal', f_warm: 'Warm', f_cool: 'Cool', f_vivid: 'Vivid', f_fade: 'Fade', f_mono: 'Mono', f_noir: 'Noir', f_dream: 'Dream', f_retro: 'Retro',
    // settings
    settingsActivity: 'Settings and activity', howYouUse: 'How you use Sada', archive: 'Archive', yourActivity: 'Your activity', notifications: 'Notifications', whoCanSee: 'Who can see your content', accountPrivacy: 'Account privacy', private: 'Private', public: 'Public',
    yourApp: 'Your app and media', aiSettings: 'AI and key', connected: 'Connected', notSet: 'Not set', voice: 'Voice', aiVoiceShort: 'AI voice', phoneVoiceShort: 'iPhone voice', display: 'Theme and photos', language: 'Language', characters: 'Characters', createChar: 'Create a character', manageChars: 'Manage characters',
    exportData: 'Export my data', about: 'About', resetAll: 'Delete all data', confirmReset: 'Delete all posts, messages and characters you created? This cannot be undone.', madeFor: 'every account is AI except you',
    apiKey: 'OpenRouter key', apiKeyHint: 'Stored on this device only. Get one at openrouter.ai/keys', model: 'Model', modelHint: 'A model that can see images is best, so characters understand your photos.',
    charImages: 'Photos in character posts', charImagesHint: 'Free generated photos. Turn off if slow.', saved2: 'Saved', needKey: 'Add your OpenRouter key in Settings first', aiError: 'AI error',
    voiceType: 'Voice type', voiceAI: '✨ AI voice (most natural)', voicePhone: 'iPhone voice (free)', aiVoiceName: 'Her voice', voiceAIHint: 'A natural voice from your same OpenRouter key (about 2–4 cents per message). Falls back to the iPhone voice if it fails.', voiceAuto2: 'Auto',
    voiceNotes: 'Voice notes in DMs', voiceNotesHint: 'How often characters send you voice messages.', vnOff: 'Never', vnSome: 'Sometimes', vnOften: 'Often', voiceTest: 'Test voice', voiceAuto: 'Read their text messages aloud',
    theme: 'Theme', dark: 'Dark', light: 'Light', system: 'System', imageQuality: 'Photo quality', imageQualityHint: 'Data saver loads smaller photos (faster on slow internet).', qHigh: 'High', qLow: 'Data saver',
    privateAccount: 'Private account', privateHint: 'New followers have to send you a request first.', hideLikeCounts: 'Hide like counts', hideLikesHint: 'You won’t see the number of likes on other posts.', pushNotifs: 'Push notifications', pushHint: 'Get notified on your iPhone when characters react while the app is closed.',
    dailyAvg: 'Daily average', recentSearches: 'Recent searches', storiesArchive: 'Stories', postsArchive: 'Posts', noArchive: 'Stories archive', noArchiveSub: 'Your stories are kept here after they disappear from your profile.', noArchivedPosts: 'No archived posts',
    changePhoto: 'Change profile photo', yourName: 'Name', yourHandle: 'Username', yourBio: 'Bio', link: 'Link', interests: 'Interests', emojiAvatar: 'Emoji (if no photo)', nameRequired: 'Please write a name and a username',
    charEmoji: 'Avatar emoji', charColor: 'Colour', charName: 'Name', charHandle: 'Username', category: 'Category', categoryPh: 'e.g. Photographer', charBio: 'Bio', charPersonality: 'Personality and way of talking', look: 'Look (for her photos)', lookPh: 'e.g. 24 year old woman, long red hair, green eyes, freckles', lookHint: 'Every photo of her uses this, so she always looks the same.', topic: 'Topic',
    charLang: 'Language', langAr: 'Arabic', langEn: 'English', langBoth: 'Both', created: 'Character created', handleTaken: 'That username is taken',
    aboutApp: 'Sada is a photo social network where you are the only human. Every account around you is an AI character who posts, comments, sends stories and messages you.',
    // onboarding
    welcome: 'Welcome to Sada', welcomeSub: 'A photo social network where you are the only human. Everyone around you is an AI character.', getStarted: 'Get started', createAccount: 'Create your profile', obProfile: 'This is how characters will see you.',
    connectAI: 'Connect the AI', obKey: 'Paste your OpenRouter key so the characters can post, comment and chat with you.', skipForNow: 'Skip for now', welcomeToast: 'Welcome, {n}!',
    installTitle: 'Install Sada', installText: 'Tap Share, then "Add to Home Screen" to use Sada like an app.',
  },
  ar: {
    app: 'صدى', home: 'الرئيسية', explore: 'استكشاف', reels: 'ريلز', profile: 'حسابي', post: 'منشور', story: 'قصة', create: 'إنشاء', notifs: 'الإشعارات', messages: 'الرسائل', settings: 'الإعدادات', search: 'بحث',
    back: 'رجوع', next: 'التالي', start: 'ابدأ', done: 'تم', save: 'حفظ', cancel: 'إلغاء', del: 'حذف', edit: 'تعديل', share: 'مشاركة', send: 'إرسال', remove: 'إزالة', confirm: 'تأكيد', copy: 'نسخ', play: 'تشغيل', undo: 'تراجع', more: 'المزيد', new: 'جديد', on: 'شغّال', off: 'مطفي', loading: 'عم يحمّل…', gotIt: 'تمام',
    you: 'أنت', now: 'الآن', m: 'د', h: 'س', d: 'ي', justNow: 'هلّق', minAgo: 'قبل {n} دقيقة', hAgo: 'قبل {n} ساعة', dAgo: 'قبل {n} يوم',
    activeNow: 'متصلة الآن', activeAgo: 'كانت متصلة قبل {n}',
    yourStory: 'قصتك', suggested: 'مقترحات لك', suggestedForYou: 'مقترح لك', seeAll: 'عرض الكل', followsYou: 'بتتابعك', follow: 'متابعة', followBack: 'رد المتابعة', following: 'متابَع', unfollow: 'إلغاء المتابعة', unfollowQ: 'إلغاء متابعة ‎@{h}؟',
    caughtUp: 'شفت كل شي جديد', caughtSub: 'شفت كل المنشورات الجديدة من آخر يومين.', olderPosts: 'منشورات أقدم', noMoreKey: 'ضيف مفتاح OpenRouter لتضل توصلك منشورات جديدة.', addKey: 'إضافة المفتاح',
    welcomeFeed: 'أهلاً فيك بصدى', welcomeFeedSub: 'منشورات الناس يلي بتتابعهم بتطلع هون.', refresh: 'منشورات جديدة', posting: 'عم ينشر…', posted: 'تم نشر منشورك', favorites: 'المفضلة', noFavs: 'ضيف حسابات للمفضلة من قائمة ••• على منشوراتهم.',
    likedBy: 'أعجب', and: 'و', others: 'غيرهم', other1: 'غيرها', othersLc: 'آخرين', post1Lc: 'منشور', minAgo1: 'قبل دقيقة', hAgo1: 'قبل ساعة', dAgo1: 'قبل يوم', viewReplies1: 'عرض رد واحد', likesT: 'الإعجابات', likes: 'إعجاب', like1: 'إعجاب', beFirst: 'كن أول من يعجب بهذا', viewAll: 'عرض كل التعليقات ({n})', typing: 'عم تكتب…',
    savedToast: 'انحفظ', removedSaved: 'انشال من المحفوظات', postHidden: 'تمام، رح تشوف منشورات أقل متل هيك.', copied: 'تم النسخ',
    unsave: 'إلغاء الحفظ', copyLink: 'نسخ الرابط', addFav: 'إضافة للمفضلة', removeFav: 'إزالة من المفضلة', addedFav: 'انضافت للمفضلة', removedFav: 'انشالت من المفضلة', aboutAccount: 'عن هذا الحساب', notInterested: 'غير مهتم', copyCaption: 'نسخ الوصف', report: 'إبلاغ', thanksReport: 'شكراً إنك خبرتنا',
    saveToColl: 'حفظ بمجموعة', saveTo: 'حفظ في', newCollection: 'مجموعة جديدة', collName: 'اسم المجموعة', collMade: 'انعملت المجموعة', savedToColl: 'انحفظ في {c}', allPosts: 'كل المنشورات', collEmpty: 'ابدأ احفظ', collEmptySub: 'احفظ صور وفيديوهات بهالمجموعة.', rename: 'تغيير الاسم', deleteColl: 'حذف المجموعة', deleteCollQ: 'تحذف المجموعة؟', deleteCollSub: 'المنشورات بتضل بالمحفوظات.',
    quickReactions: 'ردود سريعة',
    closeFriends: 'الأصدقاء المقربون', cfHint: 'بس الناس يلي بقائمتك بيشوفوا القصص يلي بتشاركها مع الأصدقاء المقربين. ما حدا بيعرف إذا ضفته أو شلته.', cfPickFirst: 'اختار أصدقاءك المقربين أول', cfShared: 'انشاركت مع الأصدقاء المقربين', people: 'شخص',
    pinToProfile: 'تثبيت على حسابك', unpin: 'إلغاء التثبيت', pinned: 'تم التثبيت على حسابك', unpinned: 'انلغى التثبيت', mute: 'كتم', unmute: 'إلغاء الكتم', mutedT: 'ما رح تشوف منشورات وقصص {u}. ما رح يعرفوا.', unmutedT: 'انلغى كتم {u}',
    archiveIt: 'أرشفة', showOnProfile: 'إظهار على الحساب', archived: 'انأرشف', restored: 'رجع على حسابك', hideLikeCount: 'إخفاء عدد الإعجابات', unhideLikes: 'إظهار عدد الإعجابات', turnOffComments: 'إيقاف التعليقات', turnOnComments: 'تشغيل التعليقات', editCaption: 'تعديل الوصف',
    confirmDeletePost: 'حذف المنشور؟', deletePostSub: 'ما رح تقدر ترجعه.', aboutText: 'معلومات عن الحسابات على صدى.', dateJoined: 'تاريخ الانضمام', accountBased: 'مكان الحساب', verified: 'موثّق', verifiedHint: 'حساب معروف', aiCharacter: 'شخصية ذكاء اصطناعي', aiCharacterHint: 'كل حدا على صدى شخصية ذكاء اصطناعي إلا أنت.',
    addCommentShort: 'اكتب تعليق…', viewInsights: 'عرض الإحصائيات', insights: 'إحصائيات المنشور', accountsReached: 'الحسابات يلي وصلها', followersLc: 'المتابعين', nonFollowers: 'غير المتابعين', profileVisits: 'زيارات الحساب', follows: 'متابعات جديدة',
    writeMessage: 'اكتب رسالة…', sendSeparately: 'إرسال لكل واحد', addToStory: 'إضافة للقصة', shareTo: 'مشاركة إلى…', sent: 'انبعتت', storyShared: 'انضافت لقصتك',
    comments: 'التعليقات', commentsT: 'التعليقات', reply: 'رد', author: 'صاحبة المنشور', noComments: 'لا تعليقات بعد', startConvo: 'ابدأ المحادثة.', hideReplies: 'إخفاء الردود', viewReplies: 'عرض {n} ردود', someoneTyping: 'في حدا عم يكتب تعليق…',
    addComment: 'اكتب تعليق لـ {h}…', writeReply: 'اكتب رد…', replyingTo: 'رد على', postBtn: 'نشر', deleteComment: 'حذف التعليق؟',
    t_all: 'لك', t_art: 'فن', t_travel: 'سفر', t_fitness: 'رياضة', t_food: 'أكل', t_fashion: 'ستايل', t_books: 'كتب', t_music: 'موسيقى', t_gaming: 'ألعاب', t_nature: 'طبيعة', t_study: 'دراسة', t_fun: 'ضحك',
    nothingHere: 'ما في شي هون لسا', exploreEmpty: 'اسحب منشورات جديدة من الرئيسية وبتطلع هون.', accounts: 'حسابات', tags: 'وسوم', places: 'أماكن', recent: 'الأخيرة', clearAll: 'مسح الكل', noResults: 'ما في نتائج', postsLc: 'منشور', top: 'الأفضل', recentT: 'الأحدث', discoverPeople: 'اكتشف أشخاص',
    originalAudio: 'صوت أصلي', noReels: 'ما في ريلز لسا', noReelsSub: 'منشورات الصور من الشخصيات بتشتغل هون.', voiceOn: 'صوت الوصف شغّال', voiceOff: 'صوت الوصف مطفي', reelSound: 'الصوت',
    posts: 'منشورات', followers: 'متابِع', followingCount: 'يتابع', message: 'رسالة', editProfile: 'تعديل الحساب', shareProfile: 'مشاركة الحساب', followedBy: 'بيتابعها', noPostsYet: 'لا منشورات بعد', noTagged: 'ما في صور إلها لسا', tagged: 'الإشارات', saved: 'المحفوظات', likedPosts: 'منشورات أعجبتك',
    shareFirst: 'شارك صور', shareFirstSub: 'لما تشارك صور، بتطلع على حسابك.', shareFirstBtn: 'شارك أول صورة إلك', noSaved: 'احفظ', noSavedSub: 'احفظ الصور يلي بدك تشوفها مرة تانية. بس أنت بتشوف محفوظاتك.',
    noTaggedMe: 'صور إلك', noTaggedMeSub: 'لما حدا يعملك إشارة بصورة، بتطلع هون.', highlights: 'أبرز القصص', nobodyYet: 'ما في حدا لسا', andMore: 'و{n} غيرهم', removeFollower: 'إزالة المتابِع', removeFollowerQ: 'إزالة المتابِع؟', removeFollowerSub: 'ما رح نخبره إنه انشال.',
    copyProfileUrl: 'نسخ رابط الحساب', sendMessage: 'إرسال رسالة', deleteChar: 'حذف الشخصية', confirmDeleteChar: 'حذف هالشخصية وكل منشوراتها؟', storyHighlight: 'قصة مميزة', highlight: 'تمييز', addToHighlight: 'إضافة للمميزة', highlightName: 'اسم المميزة', addedHighlight: 'انضافت للمميزة', emptyHighlight: 'هالمميزة فاضية', needStoriesFirst: 'نزّل قصة أول، وبعدين ضيفها للمميزة.', pickStoryHint: 'افتح قصة واضغط تمييز.',
    today: 'اليوم', thisWeek: 'هذا الأسبوع', thisMonth: 'هذا الشهر', earlier: 'أقدم', followRequests: 'طلبات المتابعة', noRequests: 'ما في طلبات متابعة', noNotifs: 'التفاعل على منشوراتك', noNotifsSub: 'لما حدا يعجب أو يعلّق على منشوراتك، رح تشوفه هون.',
    nLiked: 'أعجبها منشورك.', nCommented: 'علّقت', nReplied: 'ردّت على تعليقك', nFollowed: 'صارت تتابعك.', nRequested: 'طلبت تتابعك.', nMessaged: 'بعتتلك رسالة', nLikedComment: 'أعجبها تعليقك', nStoryLike: 'أعجبتها قصتك.', nMentioned: 'ذكرتك',
    noMsgs: 'لا رسائل بعد', noMsgsSub: 'احكي مع أي حدا بتتابعه.', newMessage: 'رسالة جديدة', yourNote: 'ملاحظتك', noteAdd: 'ملاحظة…', noteAsk: 'شارك ملاحظة قصيرة (60 حرف)', noteShared: 'انشارت ملاحظتك',
    typeMsg: 'رسالة…', photo: 'صورة', seen: 'شافتها', youSentPhoto: 'بعتت صورة', sentPhoto: 'بعتت صورة', sentVoice: 'بعتت رسالة صوتية', youSharedPost: 'شاركت منشور', sharedPost: 'شاركت منشور', youRepliedStory: 'رديت على قصتها', repliedStory: 'ردّت على قصتك', youPrefix: 'أنت:',
    seeTranscript: 'عرض النص', postUnavailable: 'المنشور مش موجود', repliedYourStory: 'ردّت على قصتك', youRepliedYourStory: 'رديت على قصتك', youRepliedTheirStory: 'رديت على قصتها', youRepliedTo: 'رديت', repliedToYou: 'ردّت عليك', replyingYou: 'رد على حالك',
    youFollowEachOther: 'إنتو بتتابعوا بعض على صدى', viewProfile: 'عرض الحساب', unsend: 'إلغاء الإرسال',
    activity: 'النشاط', viewers: 'مشاهد', noViewers: 'ما في مشاهدين لسا', viewPost: 'عرض المنشور', deleteStory: 'حذف القصة؟',
    newPost: 'منشور جديد', newStory: 'إضافة لقصتك', postU: 'منشور', storyU: 'قصة', choosePhotos: 'اختر صور', upTo10: 'لحد 10 صور بمنشور واحد', storyHint: 'اختر صورة لقصتك', gallery: 'المعرض', aiPhoto: 'صورة AI', textPost: 'نص', original: 'أصلي',
    aiPhotoHint: 'اوصف صورة وبتنعملك (مجاناً، بتاخد حوالي 20 ثانية).', aiPhotoPh: 'مثلاً: طاولة بكافيه دافي عليها لاتيه وكتاب جنب الشباك', aiIdeas: 'غروب الشمس على البحر|مكتبي مع قهوة ولابتوب|صحن بان كيك طازة|شارع ممطر بالليل|جبال وبحيرة|قطة صغيرة على الكنباية',
    generate: 'اعمل الصورة', generatingImg: 'عم نعمل صورتك…', useThis: 'استخدم هالصورة', whatsNew: 'شو ببالك؟', writeSomething: 'اكتب شي أول', writeCaption: 'اكتب وصف…', tagPeople: 'إشارة لأشخاص', addLocation: 'إضافة مكان', alsoStory: 'شاركه كمان بقصتك',
    saveDraftQ: 'تحفظه كمسودة؟', saveDraftSub: 'بتقدر تكمّل المنشور بعدين من المسودات.', saveDraft: 'حفظ كمسودة', keepEditing: 'كمّل تعديل', draftSaved: 'انحفظ بالمسودات', drafts: 'المسودات', delDraftQ: 'تحذف هالمسودة؟',
    discardQ: 'تجاهل المنشور؟', discardSub: 'إذا طلعت، تعديلاتك ما رح تنحفظ.', discard: 'تجاهل', typeSomething: 'اكتب شي…',
    f_normal: 'عادي', f_warm: 'دافي', f_cool: 'بارد', f_vivid: 'حيوي', f_fade: 'باهت', f_mono: 'رمادي', f_noir: 'نوار', f_dream: 'حالم', f_retro: 'ريترو',
    settingsActivity: 'الإعدادات والنشاط', howYouUse: 'كيف بتستخدم صدى', archive: 'الأرشيف', yourActivity: 'نشاطك', notifications: 'الإشعارات', whoCanSee: 'مين بيقدر يشوف محتواك', accountPrivacy: 'خصوصية الحساب', private: 'خاص', public: 'عام',
    yourApp: 'التطبيق والوسائط', aiSettings: 'الذكاء الاصطناعي والمفتاح', connected: 'متصل', notSet: 'مش مضاف', voice: 'الصوت', aiVoiceShort: 'صوت AI', phoneVoiceShort: 'صوت الآيفون', display: 'المظهر والصور', language: 'اللغة', characters: 'الشخصيات', createChar: 'أنشئ شخصية', manageChars: 'إدارة الشخصيات',
    exportData: 'تصدير بياناتي', about: 'عن صدى', resetAll: 'حذف كل البيانات', confirmReset: 'حذف كل المنشورات والرسائل والشخصيات يلي عملتها؟ ما في رجعة.', madeFor: 'كل الحسابات ذكاء اصطناعي إلا أنت',
    apiKey: 'مفتاح OpenRouter', apiKeyHint: 'بينحفظ على جهازك بس. بتجيبه من openrouter.ai/keys', model: 'النموذج', modelHint: 'الأفضل نموذج بيشوف الصور، مشان الشخصيات تفهم صورك.',
    charImages: 'صور بمنشورات الشخصيات', charImagesHint: 'صور مولّدة مجاناً. طفّيها إذا كانت بطيئة.', saved2: 'انحفظ', needKey: 'ضيف مفتاح OpenRouter من الإعدادات أول', aiError: 'خطأ من الذكاء الاصطناعي',
    voiceType: 'نوع الصوت', voiceAI: '✨ صوت AI (الأطبع)', voicePhone: 'صوت الآيفون (مجاني)', aiVoiceName: 'صوتها', voiceAIHint: 'صوت طبيعي من نفس مفتاح OpenRouter (حوالي 2-4 سنت للرسالة). إذا ما زبط بيرجع لصوت الآيفون.', voiceAuto2: 'تلقائي',
    voiceNotes: 'رسائل صوتية بالدردشة', voiceNotesHint: 'قديش الشخصيات تبعتلك رسائل صوتية.', vnOff: 'أبداً', vnSome: 'أحياناً', vnOften: 'كتير', voiceTest: 'جرّب الصوت', voiceAuto: 'اقرأ رسائلهم النصية بصوت عالي',
    theme: 'المظهر', dark: 'داكن', light: 'فاتح', system: 'حسب الجهاز', imageQuality: 'جودة الصور', imageQualityHint: 'توفير البيانات بيحمّل صور أصغر (أسرع على نت ضعيف).', qHigh: 'عالية', qLow: 'توفير البيانات',
    privateAccount: 'حساب خاص', privateHint: 'المتابعين الجداد لازم يبعتولك طلب أول.', hideLikeCounts: 'إخفاء أعداد الإعجابات', hideLikesHint: 'ما رح تشوف عدد الإعجابات على منشورات غيرك.', pushNotifs: 'إشعارات الآيفون', pushHint: 'بيوصلك إشعار لما الشخصيات تتفاعل والتطبيق مسكّر.',
    dailyAvg: 'المعدل اليومي', recentSearches: 'عمليات البحث الأخيرة', storiesArchive: 'القصص', postsArchive: 'المنشورات', noArchive: 'أرشيف القصص', noArchiveSub: 'قصصك بتنحفظ هون بعد ما تختفي من حسابك.', noArchivedPosts: 'ما في منشورات مؤرشفة',
    changePhoto: 'تغيير صورة الحساب', yourName: 'الاسم', yourHandle: 'اسم المستخدم', yourBio: 'النبذة', link: 'رابط', interests: 'اهتماماتك', emojiAvatar: 'إيموجي (إذا ما في صورة)', nameRequired: 'اكتب اسم واسم مستخدم',
    charEmoji: 'إيموجي الصورة', charColor: 'اللون', charName: 'الاسم', charHandle: 'اسم المستخدم', category: 'التصنيف', categoryPh: 'مثلاً: مصورة', charBio: 'النبذة', charPersonality: 'الشخصية وطريقة الحكي', look: 'شكلها (لصورها)', lookPh: 'مثلاً: بنت عمرها 24، شعر أحمر طويل، عيون خضر، نمش', lookHint: 'كل صورها بتستخدم هالوصف، فبتضل نفس الشكل.', topic: 'الاهتمام',
    charLang: 'اللغة', langAr: 'عربي', langEn: 'إنجليزي', langBoth: 'الاتنين', created: 'انعملت الشخصية', handleTaken: 'اسم المستخدم مأخوذ',
    aboutApp: 'صدى شبكة صور اجتماعية أنت الإنسان الوحيد فيها. كل الحسابات حواليك شخصيات ذكاء اصطناعي بتنشر وبتعلّق وبتنزّل قصص وبتبعتلك رسائل.',
    welcome: 'أهلاً فيك بصدى', welcomeSub: 'شبكة صور اجتماعية أنت الإنسان الوحيد فيها. كل يلي حواليك شخصيات ذكاء اصطناعي.', getStarted: 'يلا نبلش', createAccount: 'اعمل حسابك', obProfile: 'هيك رح تشوفك الشخصيات.',
    connectAI: 'وصّل الذكاء الاصطناعي', obKey: 'حط مفتاح OpenRouter مشان الشخصيات تنشر وتعلّق وتحكي معك.', skipForNow: 'تخطّي هلّق', welcomeToast: 'أهلاً {n}!',
    installTitle: 'ثبّت صدى', installText: 'اضغط مشاركة، وبعدين "إضافة إلى الشاشة الرئيسية" لتستخدم صدى متل التطبيق.',
  },
};
let LANG = 'en';
const tn = (n, one, many) => t(n === 1 ? one : many).replace('{n}', n);
const t = (k) => (STR[LANG] && STR[LANG][k]) || STR.en[k] || k;
function setLang(l) { LANG = l; document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; }
function ago(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return t('now');
  if (s < 3600) return Math.floor(s / 60) + t('m');
  if (s < 86400) return Math.floor(s / 3600) + t('h');
  if (s < 7 * 86400) return Math.floor(s / 86400) + t('d');
  return Math.floor(s / (7 * 86400)) + (LANG === 'ar' ? 'أ' : 'w');
}
