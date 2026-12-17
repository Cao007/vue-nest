/** 简体中文语言包：新增文案时同步补充 en-US.ts 中的同名键 */
export default {
  app: {
    title: '中后台管理系统'
  },

  route: {
    login: '登录',
    forbidden: '无权限',
    notFound: '页面不存在'
  },

  menu: {
    dashboard: '首页',
    profile: '个人中心',
    system: '系统管理',
    systemUser: '用户管理',
    systemRole: '角色管理',
    systemMenu: '菜单管理',
    systemDict: '数据字典',
    systemConfig: '参数配置',
    systemJob: '定时任务',
    log: '日志管理',
    logOperation: '操作日志',
    logLogin: '登录日志'
  },

  navbar: {
    light: '切换亮色',
    dark: '切换暗色',
    profile: '个人中心',
    logout: '退出登录',
    logoutConfirm: '确定要退出登录吗？',
    logoutConfirmButton: '退出',
    notLoggedIn: '未登录',
    language: '切换语言',
    zhCN: '简体中文',
    enUS: 'English'
  },

  common: {
    tip: '提示',
    confirm: '确定',
    cancel: '取消',
    close: '关闭',
    search: '查询',
    reset: '重置',
    refresh: '刷新',
    edit: '编辑',
    delete: '删除',
    detail: '详情',
    save: '保存',
    all: '全部',
    enabled: '启用',
    disabled: '禁用',
    success: '成功',
    failed: '失败',
    status: '状态',
    keyword: '关键字',
    remark: '备注',
    optional: '选填',
    actions: '操作',
    sort: '排序',
    createSuccess: '新增成功',
    updateSuccess: '修改成功',
    deleteSuccess: '删除成功',
    statusEnabled: '已启用',
    statusDisabled: '已禁用',
    iconPicker: {
      placeholder: '请选择图标',
      searchPlaceholder: '搜索图标',
      clear: '清空图标',
      empty: '无匹配图标'
    }
  },

  table: {
    settingTitle: '列设置',
    settingTip: '拖动可调整列顺序'
  },

  tagsView: {
    closeCurrent: '关闭当前',
    closeOthers: '关闭其他',
    closeAll: '关闭全部'
  },

  request: {
    failed: '请求失败',
    failedWithStatus: '请求失败（{status}）',
    sessionExpired: '登录状态已过期，请重新登录',
    networkError: '网络异常，请确认后端服务已启动'
  },

  login: {
    brandTitle1: '通用中后台',
    brandTitle2: '全栈脚手架',
    brandDesc:
      'Vue3 + Element Plus + NestJS + MySQL + Redis，内置 RBAC 权限、字典、参数、操作日志、文件上传与定时任务，开箱即可承载业务开发。',
    featureRbac: 'RBAC 权限',
    featureMenu: '动态菜单',
    featureToken: 'JWT 双 Token',
    featureDict: '数据字典',
    featureAudit: '操作审计',
    featureJob: '定时任务',
    welcome: '欢迎回来',
    subtitle: '请使用账号密码登录管理后台',
    usernamePlaceholder: '请输入账号',
    usernameRequired: '请输入账号',
    passwordPlaceholder: '请输入密码',
    passwordRequired: '请输入密码',
    captchaPlaceholder: '请输入验证码',
    captchaRequired: '请输入验证码',
    captchaRefresh: '点击刷新验证码',
    captchaAlt: '验证码',
    submit: '登 录',
    tipLine1: "默认账号：admin / Admin{'@'}123456（超级管理员）",
    tipLine2: "演示账号：demo / Demo{'@'}123456（仅首页与个人中心）",
    loginSuccess: '登录成功'
  },

  dashboard: {
    userCount: '用户总数',
    roleCount: '角色数量',
    todayLogin: '今日登录',
    onlineCount: '当前在线',
    loginTrend: '登录趋势',
    days7: '近 7 天',
    days14: '近 14 天',
    days30: '近 30 天',
    loginCount: '登录次数',
    recentLogins: '最近登录',
    quickEntry: '快捷入口',
    tip: '当前为通用脚手架，业务模块可按 system 模块的分层方式快速复制。',
    account: '账号',
    status: '状态',
    time: '时间'
  },

  profile: {
    title: '个人信息',
    changeAvatar: '点击更换头像',
    account: '账号：{username}',
    nickname: '昵称',
    email: '邮箱',
    phone: '手机号',
    lastLogin: '最近登录',
    createdAt: '创建时间',
    permissionCount: '权限数量',
    passwordTitle: '修改密码',
    passwordAlert: '修改成功后当前登录状态会失效，需要重新登录。',
    oldPassword: '原密码',
    newPassword: '新密码',
    confirmPassword: '确认密码',
    oldPasswordPlaceholder: '请输入原密码',
    newPasswordPlaceholder: '至少 6 位',
    confirmPasswordPlaceholder: '再次输入新密码',
    submit: '保存修改',
    avatarTooLarge: '头像不能超过 2MB',
    avatarUpdated: '头像已更新',
    oldPasswordRequired: '请输入原密码',
    newPasswordRequired: '请输入新密码',
    newPasswordLength: '新密码长度为 6-64 位',
    confirmPasswordRequired: '请再次输入新密码',
    passwordMismatch: '两次输入的密码不一致',
    passwordChanged: '密码修改成功，请重新登录',
    notLoggedIn: '未登录'
  },

  error: {
    forbiddenText: '抱歉，你没有访问该页面的权限',
    notFoundText: '页面不存在，可能已被移除或地址有误',
    backHome: '返回首页',
    backPrev: '返回上一页'
  },

  system: {
    user: {
      keywordPlaceholder: '账号 / 昵称 / 手机号',
      create: '新增用户',
      unassigned: '未分配',
      assignRoles: '分配角色',
      resetPassword: '重置密码',
      createTitle: '新增用户',
      editTitle: '编辑用户 - {name}',
      username: '账号',
      usernamePlaceholder: '登录账号',
      usernameRequired: '请输入账号',
      usernameLength: '账号长度为 2-32 位',
      password: '密码',
      passwordPlaceholder: '至少 6 位',
      passwordRequired: '请输入密码',
      passwordLength: '密码长度为 6-64 位',
      nickname: '昵称',
      nicknamePlaceholder: '展示名称',
      roles: '角色',
      rolesPlaceholder: '请选择角色',
      email: '邮箱',
      phone: '手机号',
      emailInvalid: '邮箱格式不正确',
      assignTitle: '分配角色',
      user: '用户',
      resetTitle: '重置密码',
      newPassword: '新密码',
      newPasswordRequired: '请输入新密码',
      deleteConfirm: '确定删除用户「{name}」吗？',
      roleAssigned: '角色分配成功',
      passwordReset: '密码已重置，该用户需要重新登录',
      columns: {
        id: 'ID',
        username: '账号',
        nickname: '昵称',
        roles: '角色',
        email: '邮箱',
        status: '状态',
        lastLoginAt: '最近登录',
        actions: '操作'
      }
    },

    role: {
      keywordPlaceholder: '名称 / 编码',
      create: '新增角色',
      assignMenu: '分配权限',
      createTitle: '新增角色',
      editTitle: '编辑角色 - {name}',
      name: '角色名称',
      namePlaceholder: '如：运营人员',
      nameRequired: '请输入角色名称',
      nameLength: '名称长度为 2-32 位',
      code: '角色编码',
      codePlaceholder: '小写字母开头，如：operator',
      codeRequired: '请输入角色编码',
      codePattern: '小写字母开头，可包含小写字母、数字、下划线，长度 2-64 位',
      assignTitle: '分配权限 - {name}',
      deleteConfirm: '确定删除角色「{name}」吗？',
      assigned: '权限分配成功',
      columns: {
        name: '角色名称',
        code: '角色编码',
        sort: '排序',
        status: '状态',
        remark: '备注',
        createdAt: '创建时间',
        actions: '操作'
      }
    },

    menu: {
      create: '新增菜单',
      createChild: '新增子级',
      typeDir: '目录',
      typeMenu: '页面',
      typeButton: '按钮',
      createTitle: '新增菜单',
      createChildTitle: '新增子级 - {name}',
      editTitle: '编辑菜单 - {name}',
      parent: '上级菜单',
      parentPlaceholder: '不选择则为顶级菜单',
      name: '名称',
      namePlaceholder: '菜单名称',
      nameRequired: '请输入名称',
      type: '类型',
      typeRequired: '请选择类型',
      path: '路由地址',
      pathPlaceholder: '如：/system/user',
      pathRequired: '请输入路由地址',
      component: '组件路径',
      componentPlaceholder: '如：system/user/index',
      icon: '图标',
      permission: '权限标识',
      permissionPlaceholder: '如：system:user:create',
      visible: '显示',
      show: '显示',
      hide: '隐藏',
      cache: '缓存',
      cacheOn: '缓存',
      cacheOff: '不缓存',
      deleteConfirm: '确定删除菜单「{name}」吗？',
      columns: {
        name: '名称',
        icon: '图标',
        type: '类型',
        path: '路由地址',
        component: '组件路径',
        permission: '权限标识',
        sort: '排序',
        visible: '显示',
        status: '状态',
        actions: '操作'
      }
    },

    dict: {
      keywordPlaceholder: '名称 / 编码',
      createType: '新增类型',
      createItem: '新增字典项',
      selectTypeFirst: '请先选择左侧字典类型',
      typeCreateTitle: '新增字典类型',
      typeEditTitle: '编辑字典类型 - {name}',
      itemCreateTitle: '新增字典项',
      itemEditTitle: '编辑字典项 - {name}',
      typeName: '名称',
      typeNamePlaceholder: '如：用户性别',
      typeNameRequired: '请输入名称',
      typeCode: '编码',
      typeCodePlaceholder: '如：sys_user_sex',
      typeCodeRequired: '请输入编码',
      itemType: '所属类型',
      label: '标签',
      labelPlaceholder: '展示文本，如：男',
      labelRequired: '请输入标签',
      value: '键值',
      valuePlaceholder: '存储值，如：1',
      valueRequired: '请输入键值',
      tagType: '标签样式',
      tagTypePlaceholder: '默认',
      tagTypes: {
        primary: '主要',
        success: '成功',
        warning: '警告',
        danger: '危险',
        info: '信息'
      },
      typeDeleteConfirm: '确定删除字典类型「{name}」及其字典项吗？',
      itemDeleteConfirm: '确定删除字典项「{name}」吗？',
      columns: {
        type: {
          name: '名称',
          code: '编码',
          status: '状态',
          remark: '备注',
          actions: '操作'
        },
        item: {
          label: '标签',
          value: '键值',
          sort: '排序',
          tagType: '标签样式',
          status: '状态',
          remark: '备注',
          actions: '操作'
        }
      }
    },

    config: {
      keywordPlaceholder: '名称 / 键名',
      create: '新增参数',
      builtin: '内置',
      createTitle: '新增参数',
      editTitle: '编辑参数 - {name}',
      name: '参数名称',
      namePlaceholder: '如：系统名称',
      nameRequired: '请输入参数名称',
      configKey: '参数键名',
      configKeyPlaceholder: '如：sys.name',
      configKeyRequired: '请输入参数键名',
      configValue: '参数键值',
      configValuePlaceholder: '参数值',
      configValueRequired: '请输入参数键值',
      deleteConfirm: '确定删除参数「{name}」吗？',
      columns: {
        name: '参数名称',
        configKey: '参数键名',
        configValue: '参数键值',
        builtin: '内置',
        remark: '备注',
        createdAt: '创建时间',
        actions: '操作'
      }
    },

    job: {
      keywordPlaceholder: '任务名称 / 处理器',
      create: '新增任务',
      runOnce: '执行一次',
      createTitle: '新增任务',
      editTitle: '编辑任务 - {name}',
      name: '任务名称',
      namePlaceholder: '如：清理临时文件',
      nameRequired: '请输入任务名称',
      handler: '处理器',
      handlerPlaceholder: '请选择任务处理器',
      handlerRequired: '请选择处理器',
      cron: 'Cron',
      cronPlaceholder: '0 0 2 * * *',
      cronHint: '六段式：秒 分 时 日 月 周',
      cronRequired: '请输入 Cron 表达式',
      params: '参数',
      paramsPlaceholder: 'JSON 格式，选填',
      paramsInvalid: '参数不是合法的 JSON',
      runConfirm: '确定立即执行任务「{name}」吗？',
      runQueued: '任务已加入执行队列',
      deleteConfirm: '确定删除任务「{name}」吗？',
      columns: {
        name: '任务名称',
        handler: '处理器',
        cron: 'Cron 表达式',
        params: '参数',
        status: '状态',
        lastRunAt: '最近执行',
        runCount: '执行次数',
        actions: '操作'
      }
    }
  },

  log: {
    login: {
      account: '账号',
      accountPlaceholder: '用户账号',
      time: '时间',
      rangeSeparator: '至',
      startPlaceholder: '开始时间',
      endPlaceholder: '结束时间',
      clear: '清空登录日志',
      clearConfirm: '确定清空全部登录日志吗？该操作不可恢复。',
      cleared: '已清空 {count} 条日志',
      columns: {
        username: '账号',
        ip: 'IP',
        status: '状态',
        message: '提示信息',
        userAgent: 'User-Agent',
        createdAt: '登录时间'
      }
    },

    operation: {
      operator: '操作人',
      operatorPlaceholder: '用户账号',
      path: '请求路径',
      pathPlaceholder: '如：/system/users',
      time: '时间',
      rangeSeparator: '至',
      startPlaceholder: '开始时间',
      endPlaceholder: '结束时间',
      clear: '清空日志',
      detailTitle: '日志详情',
      module: '模块',
      action: '操作',
      method: '请求方法',
      duration: '耗时',
      operatedAt: '操作时间',
      errorMsg: '错误信息',
      params: '请求参数',
      clearConfirm: '确定清空全部操作日志吗？该操作不可恢复。',
      cleared: '已清空 {count} 条日志',
      columns: {
        module: '模块',
        action: '操作',
        username: '操作人',
        method: '请求方法',
        path: '请求路径',
        ip: 'IP',
        status: '状态',
        duration: '耗时',
        createdAt: '操作时间',
        actions: '操作'
      }
    }
  }
};
