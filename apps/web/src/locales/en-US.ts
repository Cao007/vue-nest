import type { MessageSchema } from './schema';

/** English language pack: keep keys in sync with zh-CN.ts */
const enUS: MessageSchema = {
  app: {
    title: 'Admin Console'
  },

  route: {
    login: 'Sign in',
    forbidden: 'Forbidden',
    notFound: 'Not Found'
  },

  menu: {
    dashboard: 'Dashboard',
    profile: 'Profile',
    system: 'System',
    systemUser: 'Users',
    systemRole: 'Roles',
    systemMenu: 'Menus',
    systemDict: 'Dictionaries',
    systemConfig: 'Settings',
    systemJob: 'Scheduled Jobs',
    systemGenerator: 'Code Generator',
    log: 'Logs',
    logOperation: 'Operation Logs',
    logLogin: 'Login Logs'
  },

  navbar: {
    light: 'Switch to light mode',
    dark: 'Switch to dark mode',
    profile: 'Profile',
    logout: 'Sign out',
    logoutConfirm: 'Are you sure you want to sign out?',
    logoutConfirmButton: 'Sign out',
    notLoggedIn: 'Not signed in',
    language: 'Language',
    zhCN: '简体中文',
    enUS: 'English'
  },

  common: {
    tip: 'Notice',
    confirm: 'Confirm',
    cancel: 'Cancel',
    close: 'Close',
    search: 'Search',
    reset: 'Reset',
    refresh: 'Refresh',
    edit: 'Edit',
    delete: 'Delete',
    detail: 'Details',
    save: 'Save',
    all: 'All',
    enabled: 'Enabled',
    disabled: 'Disabled',
    success: 'Success',
    failed: 'Failed',
    status: 'Status',
    keyword: 'Keyword',
    remark: 'Remark',
    optional: 'Optional',
    actions: 'Actions',
    sort: 'Sort',
    createSuccess: 'Created successfully',
    updateSuccess: 'Updated successfully',
    deleteSuccess: 'Deleted successfully',
    statusEnabled: 'Enabled',
    statusDisabled: 'Disabled',
    iconPicker: {
      placeholder: 'Select an icon',
      searchPlaceholder: 'Search icons',
      clear: 'Clear icon',
      empty: 'No matching icons'
    }
  },

  table: {
    settingTitle: 'Column Settings',
    settingTip: 'Drag to reorder columns'
  },

  tagsView: {
    closeCurrent: 'Close Current',
    closeOthers: 'Close Others',
    closeAll: 'Close All'
  },

  request: {
    failed: 'Request failed',
    failedWithStatus: 'Request failed ({status})',
    sessionExpired: 'Session expired, please sign in again',
    networkError: 'Network error, please check that the server is running'
  },

  login: {
    brandTitle1: 'Full-stack Admin',
    brandTitle2: 'Scaffold',
    brandDesc:
      'Vue3 + Element Plus + NestJS + MySQL + Redis, with built-in RBAC, dictionaries, settings, operation logs, file upload and scheduled jobs, ready for business development out of the box.',
    featureRbac: 'RBAC Permissions',
    featureMenu: 'Dynamic Menus',
    featureToken: 'Dual JWT Tokens',
    featureDict: 'Data Dictionaries',
    featureAudit: 'Audit Logs',
    featureJob: 'Scheduled Jobs',
    welcome: 'Welcome back',
    subtitle: 'Sign in to the admin console with your account',
    usernamePlaceholder: 'Enter username',
    usernameRequired: 'Please enter username',
    passwordPlaceholder: 'Enter password',
    passwordRequired: 'Please enter password',
    captchaPlaceholder: 'Enter captcha',
    captchaRequired: 'Please enter captcha',
    captchaRefresh: 'Click to refresh captcha',
    captchaAlt: 'Captcha',
    submit: 'Sign in',
    tipLine1: "Default account: admin / Admin{'@'}123456 (Super Admin)",
    tipLine2: "Demo account: demo / Demo{'@'}123456 (Dashboard and Profile only)",
    loginSuccess: 'Signed in successfully'
  },

  dashboard: {
    userCount: 'Total Users',
    roleCount: 'Total Roles',
    todayLogin: 'Today Logins',
    onlineCount: 'Online Users',
    loginTrend: 'Login Trend',
    days7: 'Last 7 days',
    days14: 'Last 14 days',
    days30: 'Last 30 days',
    loginCount: 'Logins',
    recentLogins: 'Recent Logins',
    quickEntry: 'Quick Links',
    tip: 'This is a general scaffold. New business modules can be copied from the system module structure.',
    account: 'Account',
    status: 'Status',
    time: 'Time'
  },

  profile: {
    title: 'Personal Info',
    changeAvatar: 'Click to change avatar',
    account: 'Account: {username}',
    nickname: 'Nickname',
    email: 'Email',
    phone: 'Phone',
    lastLogin: 'Last Login',
    createdAt: 'Created At',
    permissionCount: 'Permissions',
    passwordTitle: 'Change Password',
    passwordAlert:
      'After changing the password, the current session will expire and you need to sign in again.',
    oldPassword: 'Current Password',
    newPassword: 'New Password',
    confirmPassword: 'Confirm Password',
    oldPasswordPlaceholder: 'Enter current password',
    newPasswordPlaceholder: 'At least 6 characters',
    confirmPasswordPlaceholder: 'Enter new password again',
    submit: 'Save Changes',
    avatarTooLarge: 'Avatar must not exceed 2MB',
    avatarUpdated: 'Avatar updated',
    oldPasswordRequired: 'Please enter current password',
    newPasswordRequired: 'Please enter new password',
    newPasswordLength: 'Password must be 6-64 characters',
    confirmPasswordRequired: 'Please enter new password again',
    passwordMismatch: 'The two passwords do not match',
    passwordChanged: 'Password changed, please sign in again',
    notLoggedIn: 'Not signed in'
  },

  error: {
    forbiddenText: 'Sorry, you do not have permission to access this page',
    notFoundText: 'The page does not exist or may have been removed',
    backHome: 'Back to Home',
    backPrev: 'Go Back'
  },

  system: {
    user: {
      keywordPlaceholder: 'Username / nickname / phone',
      create: 'New User',
      unassigned: 'Unassigned',
      assignRoles: 'Assign Roles',
      resetPassword: 'Reset Password',
      createTitle: 'New User',
      editTitle: 'Edit User - {name}',
      username: 'Username',
      usernamePlaceholder: 'Login username',
      usernameRequired: 'Please enter username',
      usernameLength: 'Username must be 2-32 characters',
      password: 'Password',
      passwordPlaceholder: 'At least 6 characters',
      passwordRequired: 'Please enter password',
      passwordLength: 'Password must be 6-64 characters',
      nickname: 'Nickname',
      nicknamePlaceholder: 'Display name',
      roles: 'Roles',
      rolesPlaceholder: 'Select roles',
      email: 'Email',
      phone: 'Phone',
      emailInvalid: 'Invalid email format',
      assignTitle: 'Assign Roles',
      user: 'User',
      resetTitle: 'Reset Password',
      newPassword: 'New Password',
      newPasswordRequired: 'Please enter new password',
      deleteConfirm: 'Are you sure you want to delete user "{name}"?',
      roleAssigned: 'Roles assigned successfully',
      passwordReset: 'Password has been reset, the user needs to sign in again',
      columns: {
        id: 'ID',
        username: 'Username',
        nickname: 'Nickname',
        roles: 'Roles',
        email: 'Email',
        status: 'Status',
        lastLoginAt: 'Last Login',
        actions: 'Actions'
      }
    },

    role: {
      keywordPlaceholder: 'Name / code',
      create: 'New Role',
      assignMenu: 'Assign Permissions',
      createTitle: 'New Role',
      editTitle: 'Edit Role - {name}',
      name: 'Role Name',
      namePlaceholder: 'e.g. Operator',
      nameRequired: 'Please enter role name',
      nameLength: 'Name must be 2-32 characters',
      code: 'Role Code',
      codePlaceholder: 'Start with a lowercase letter, e.g. operator',
      codeRequired: 'Please enter role code',
      codePattern:
        'Start with a lowercase letter, only lowercase letters, digits and underscores, 2-64 characters',
      assignTitle: 'Assign Permissions - {name}',
      deleteConfirm: 'Are you sure you want to delete role "{name}"?',
      assigned: 'Permissions assigned successfully',
      columns: {
        name: 'Role Name',
        code: 'Role Code',
        sort: 'Sort',
        status: 'Status',
        remark: 'Remark',
        createdAt: 'Created At',
        actions: 'Actions'
      }
    },

    menu: {
      create: 'New Menu',
      createChild: 'New Child',
      typeDir: 'Directory',
      typeMenu: 'Page',
      typeButton: 'Button',
      createTitle: 'New Menu',
      createChildTitle: 'New Child - {name}',
      editTitle: 'Edit Menu - {name}',
      parent: 'Parent Menu',
      parentPlaceholder: 'Leave empty for top-level menu',
      name: 'Name',
      namePlaceholder: 'Menu name',
      nameRequired: 'Please enter name',
      type: 'Type',
      typeRequired: 'Please select type',
      path: 'Route Path',
      pathPlaceholder: 'e.g. /system/user',
      pathRequired: 'Please enter route path',
      component: 'Component Path',
      componentPlaceholder: 'e.g. system/user/index',
      icon: 'Icon',
      permission: 'Permission Code',
      permissionPlaceholder: 'e.g. system:user:create',
      visible: 'Visible',
      show: 'Show',
      hide: 'Hide',
      cache: 'Cache',
      cacheOn: 'Cache',
      cacheOff: 'No Cache',
      deleteConfirm: 'Are you sure you want to delete menu "{name}"?',
      columns: {
        name: 'Name',
        icon: 'Icon',
        type: 'Type',
        path: 'Route Path',
        component: 'Component Path',
        permission: 'Permission Code',
        sort: 'Sort',
        visible: 'Visible',
        status: 'Status',
        actions: 'Actions'
      }
    },

    dict: {
      keywordPlaceholder: 'Name / code',
      createType: 'New Type',
      createItem: 'New Item',
      selectTypeFirst: 'Please select a dictionary type on the left',
      typeCreateTitle: 'New Dictionary Type',
      typeEditTitle: 'Edit Dictionary Type - {name}',
      itemCreateTitle: 'New Dictionary Item',
      itemEditTitle: 'Edit Dictionary Item - {name}',
      typeName: 'Name',
      typeNamePlaceholder: 'e.g. User Gender',
      typeNameRequired: 'Please enter name',
      typeCode: 'Code',
      typeCodePlaceholder: 'e.g. sys_user_sex',
      typeCodeRequired: 'Please enter code',
      itemType: 'Dictionary Type',
      label: 'Label',
      labelPlaceholder: 'Display text, e.g. Male',
      labelRequired: 'Please enter label',
      value: 'Value',
      valuePlaceholder: 'Stored value, e.g. 1',
      valueRequired: 'Please enter value',
      tagType: 'Tag Style',
      tagTypePlaceholder: 'Default',
      tagTypes: {
        primary: 'Primary',
        success: 'Success',
        warning: 'Warning',
        danger: 'Danger',
        info: 'Info'
      },
      typeDeleteConfirm: 'Are you sure you want to delete dictionary type "{name}" and its items?',
      itemDeleteConfirm: 'Are you sure you want to delete dictionary item "{name}"?',
      import: 'Import',
      export: 'Export',
      exportSuccess: 'Exported successfully',
      downloadTemplate: 'Download Template',
      importTitle: 'Import Dictionary Items - {name}',
      importTip:
        'Download the template and fill it in first. Only .xlsx files are supported, up to {rows} rows per import.',
      importDropText: 'Drop an Excel file here, or click to select',
      importFileTip: 'Only .xlsx format is supported',
      importSingleFile: 'Only one file can be selected at a time',
      importFileRequired: 'Please select an Excel file to import',
      importStart: 'Start Import',
      importSuccess: 'Imported {count} dictionary item(s)',
      importFailedTitle: 'Validation failed, no data was imported',
      importFailedSummary: 'Parsed {total} row(s) with {errorCount} issue(s). Please fix and upload again.',
      importErrorRow: 'Row',
      importErrorColumn: 'Column',
      importErrorMsg: 'Message',
      columns: {
        type: {
          name: 'Name',
          code: 'Code',
          status: 'Status',
          remark: 'Remark',
          actions: 'Actions'
        },
        item: {
          label: 'Label',
          value: 'Value',
          sort: 'Sort',
          tagType: 'Tag Style',
          status: 'Status',
          remark: 'Remark',
          actions: 'Actions'
        }
      }
    },

    config: {
      keywordPlaceholder: 'Name / key',
      create: 'New Setting',
      builtin: 'Built-in',
      createTitle: 'New Setting',
      editTitle: 'Edit Setting - {name}',
      name: 'Setting Name',
      namePlaceholder: 'e.g. System Name',
      nameRequired: 'Please enter setting name',
      configKey: 'Setting Key',
      configKeyPlaceholder: 'e.g. sys.name',
      configKeyRequired: 'Please enter setting key',
      configValue: 'Setting Value',
      configValuePlaceholder: 'Setting value',
      configValueRequired: 'Please enter setting value',
      deleteConfirm: 'Are you sure you want to delete setting "{name}"?',
      columns: {
        name: 'Setting Name',
        configKey: 'Setting Key',
        configValue: 'Setting Value',
        builtin: 'Built-in',
        remark: 'Remark',
        createdAt: 'Created At',
        actions: 'Actions'
      }
    },

    generator: {
      keywordPlaceholder: 'Table name / comment',
      generate: 'Generate Code',
      records: 'Generation Records',
      recordsTitle: 'Generation Records',
      recordsEmpty: 'No generation records',
      recordApplied: 'Applied',
      recordRolledBack: 'Rolled Back',
      rollback: 'Rollback',
      rollbackConfirm:
        'Roll back this generation? Modified files will be restored and created files removed.',
      rollbackSuccess: 'Rolled back successfully',
      workbenchTitle: 'Code Generation - {table}',
      columns: {
        name: 'Table',
        comment: 'Description',
        engine: 'Engine',
        columns: 'Columns',
        tableRows: 'Rows',
        createdAt: 'Created At',
        actions: 'Actions'
      },
      recordColumns: {
        resource: 'Resource',
        table: 'Table',
        time: 'Generated At',
        status: 'Status',
        actions: 'Actions'
      },
      steps: {
        basic: 'Basic Config',
        fields: 'Field Config',
        preview: 'Preview & Generate'
      },
      basic: {
        tableName: 'Table Name',
        businessName: 'Business Name',
        businessNameEn: 'English Name',
        moduleName: 'Module Key',
        moduleNameTip: 'Used as permission prefix and page folder, e.g. system / business',
        resourceName: 'Resource Key',
        resourceNameTip: 'Kebab-case, e.g. product-type',
        entityName: 'Entity Class',
        entityNameTip: 'PascalCase, e.g. ProductType',
        apiPath: 'API Prefix',
        apiPathTip: 'Lowercase segment path, e.g. system/products',
        routePath: 'Route Path',
        routePathTip: 'Starts with /, e.g. /system/product',
        parentMenu: 'Parent Menu',
        parentMenuPlaceholder: 'Leave empty for top-level menu',
        menuIcon: 'Menu Icon',
        menuSort: 'Menu Order',
        required: 'Please enter {field}',
        patternTip: 'Invalid format'
      },
      fields: {
        tip: 'Toggle list/query/form to control generated code; system fields are read-only.',
        columnName: 'Column',
        name: 'Field',
        label: 'Chinese Label',
        labelEn: 'English Label',
        component: 'Component',
        list: 'List',
        query: 'Query',
        form: 'Form',
        required: 'Required',
        systemField: 'System',
        invalidTip: 'Please check field names (camelCase, unique) and labels (must not be empty)',
        components: {
          input: 'Input',
          textarea: 'Textarea',
          number: 'Number',
          switch: 'Switch',
          datetime: 'Datetime'
        }
      },
      preview: {
        refresh: 'Refresh Preview',
        copy: 'Copy Code',
        copied: 'Copied to clipboard',
        copyFailed: 'Copy failed, please copy manually',
        download: 'Download ZIP',
        downloadSuccess: 'Downloaded successfully',
        apply: 'Write to Project',
        applyConfirm: 'This will modify or create source files. Continue?',
        applyConflictConfirm:
          'Conflicting files exist (existing files not generated). Continue will overwrite them. Continue?',
        applySuccess:
          'Wrote {count} files. Run pnpm seed to sync menus and permissions, then restart the server.',
        applyDisabledTip:
          'Current environment only allows preview and download, writing source files is disabled',
        warnings: 'Notes',
        files: 'Files',
        viewDiff: 'Diff',
        viewFull: 'Full Code',
        noFile: 'Select a file on the left to view code',
        rollbackLast: 'Rollback This Generation',
        emptyPreview: 'No generated files',
        status: {
          create: 'New',
          update: 'Modified',
          unchanged: 'Unchanged',
          conflict: 'Conflict'
        }
      },
      drawer: {
        cancel: 'Cancel',
        prev: 'Previous',
        next: 'Next',
        close: 'Close'
      }
    },

    job: {
      keywordPlaceholder: 'Job name / handler',
      create: 'New Job',
      runOnce: 'Run Once',
      createTitle: 'New Job',
      editTitle: 'Edit Job - {name}',
      name: 'Job Name',
      namePlaceholder: 'e.g. Clean temporary files',
      nameRequired: 'Please enter job name',
      handler: 'Handler',
      handlerPlaceholder: 'Select job handler',
      handlerRequired: 'Please select handler',
      cron: 'Cron',
      cronPlaceholder: '0 0 2 * * *',
      cronHint: '6 fields: second minute hour day month weekday',
      cronRequired: 'Please enter Cron expression',
      params: 'Params',
      paramsPlaceholder: 'JSON format, optional',
      paramsInvalid: 'Params is not valid JSON',
      runConfirm: 'Are you sure you want to run job "{name}" now?',
      runQueued: 'Job has been queued for execution',
      deleteConfirm: 'Are you sure you want to delete job "{name}"?',
      columns: {
        name: 'Job Name',
        handler: 'Handler',
        cron: 'Cron Expression',
        params: 'Params',
        status: 'Status',
        lastRunAt: 'Last Run',
        runCount: 'Run Count',
        actions: 'Actions'
      }
    }
  },

  log: {
    login: {
      account: 'Account',
      accountPlaceholder: 'User account',
      time: 'Time',
      rangeSeparator: 'to',
      startPlaceholder: 'Start time',
      endPlaceholder: 'End time',
      clear: 'Clear Login Logs',
      clearConfirm: 'Are you sure you want to clear all login logs? This cannot be undone.',
      cleared: 'Cleared {count} log(s)',
      columns: {
        username: 'Account',
        ip: 'IP',
        status: 'Status',
        message: 'Message',
        userAgent: 'User-Agent',
        createdAt: 'Login Time'
      }
    },

    operation: {
      operator: 'Operator',
      operatorPlaceholder: 'User account',
      path: 'Request Path',
      pathPlaceholder: 'e.g. /system/users',
      time: 'Time',
      rangeSeparator: 'to',
      startPlaceholder: 'Start time',
      endPlaceholder: 'End time',
      clear: 'Clear Logs',
      detailTitle: 'Log Details',
      module: 'Module',
      action: 'Action',
      method: 'Method',
      duration: 'Duration',
      operatedAt: 'Operated At',
      errorMsg: 'Error Message',
      params: 'Request Params',
      clearConfirm: 'Are you sure you want to clear all operation logs? This cannot be undone.',
      cleared: 'Cleared {count} log(s)',
      columns: {
        module: 'Module',
        action: 'Action',
        username: 'Operator',
        method: 'Method',
        path: 'Request Path',
        ip: 'IP',
        status: 'Status',
        duration: 'Duration',
        createdAt: 'Operated At',
        actions: 'Actions'
      }
    }
  }
};

export default enUS;
