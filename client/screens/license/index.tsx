import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useTheme } from '@/hooks/useTheme';
import { useLicense, LicenseStatus } from '@/contexts/LicenseContext';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { createStyles } from './styles';

// 版本号 - 每次 OTA 更新后修改此值
const APP_VERSION = 'v1.0.5-OTA';

// 授权类型配置
const LICENSE_TYPES = [
  { key: 'trial', label: '试用版', days: 1 },
  { key: 'monthly', label: '月卡', days: 30 },
  { key: 'half_yearly', label: '半年卡', days: 180 },
  { key: 'yearly', label: '年卡', days: 365 },
];

export default function LicenseScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  
  const {
    licenseStatus,
    isLoading,
    user,
    isAuthenticated,
    activateLicense,
    verifyLicense,
    createLicenses,
    login,
    initAdmin,
    backendUrl,
    isBackendConfigured,
    configureBackend,
  } = useLicense();

  // 本地状态
  const [licenseCode, setLicenseCode] = useState('');
  const [isActivating, setIsActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 后端配置状态
  const [showConfig, setShowConfig] = useState(!isBackendConfigured);
  const [configUrl, setConfigUrl] = useState('http://121.196.226.188:9091');
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  
  // 当 backendUrl 更新时，只有在它是有效的公网地址时才同步到 configUrl
  useEffect(() => {
    if (backendUrl && !backendUrl.includes('192.168.') && !backendUrl.includes('localhost') && !backendUrl.includes('127.0.0.1')) {
      setConfigUrl(backendUrl);
    }
  }, [backendUrl]);

  // 管理员状态
  const [selectedType, setSelectedType] = useState('trial');
  const [count, setCount] = useState('1');
  const [isCreating, setIsCreating] = useState(false);
  const [createdCodes, setCreatedCodes] = useState<string[]>([]);

  // 登录状态
  const [showLogin, setShowLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // 如果后端已配置，不显示配置界面
  // showConfig 的初始值根据 isBackendConfigured 设置

  // 页面加载时验证授权
  useEffect(() => {
    if (!isLoading && isBackendConfigured) {
      verifyLicense();
    }
  }, [isLoading, isBackendConfigured, verifyLicense]);

  // 配置后端地址
  const handleConfigureBackend = async () => {
    if (!configUrl.trim()) {
      setConfigError('请输入服务器地址');
      return;
    }

    setIsConfiguring(true);
    setConfigError(null);

    const success = await configureBackend(configUrl.trim());

    if (success) {
      setShowConfig(false);
      Alert.alert('成功', '服务器配置成功！');
      // 配置成功后验证授权
      verifyLicense();
    } else {
      setConfigError('连接失败，请检查地址是否正确');
    }

    setIsConfiguring(false);
  };

  // 激活授权码
  const handleActivate = async () => {
    if (!licenseCode.trim()) {
      setError('请输入授权码');
      return;
    }

    if (licenseCode.length !== 16) {
      setError('授权码应为16位字符');
      return;
    }

    setIsActivating(true);
    setError(null);

    const result = await activateLicense(licenseCode.trim().toUpperCase());

    if (result.success) {
      setLicenseCode('');
      Alert.alert('成功', '授权激活成功！');
    } else {
      setError(result.error || '激活失败');
    }

    setIsActivating(false);
  };

  // 创建授权码（管理员）
  const handleCreateLicenses = async () => {
    const countNum = parseInt(count, 10);
    if (isNaN(countNum) || countNum < 1 || countNum > 100) {
      Alert.alert('错误', '数量必须在1-100之间');
      return;
    }

    setIsCreating(true);
    const result = await createLicenses(selectedType, countNum);
    setIsCreating(false);

    if (result.success && result.codes) {
      setCreatedCodes(result.codes);
      Alert.alert('成功', `成功创建 ${result.codes.length} 个授权码`);
    } else {
      Alert.alert('错误', result.error || '创建失败');
    }
  };

  // 复制授权码
  const handleCopyCode = async (code: string) => {
    await Clipboard.setStringAsync(code);
    Alert.alert('已复制', code);
  };

  // 登录
  const handleLogin = async () => {
    if (!loginEmail || !loginPassword) {
      Alert.alert('错误', '请输入邮箱和密码');
      return;
    }

    setIsLoggingIn(true);
    const result = await login(loginEmail, loginPassword);
    setIsLoggingIn(false);

    if (result.success) {
      setShowLogin(false);
      setLoginEmail('');
      setLoginPassword('');
    } else {
      Alert.alert('错误', result.error || '登录失败');
    }
  };

  // 渲染后端配置
  const renderBackendConfig = () => {
    if (!showConfig) {
      return (
        <TouchableOpacity 
          style={styles.configToggle}
          onPress={() => setShowConfig(true)}
        >
          <FontAwesome6 name="server" size={16} color={theme.textMuted} />
          <Text style={styles.configToggleText}>
            服务器: {backendUrl || '未配置'}
          </Text>
          <FontAwesome6 name="chevron-down" size={12} color={theme.textMuted} />
        </TouchableOpacity>
      );
    }

    return (
      <View style={styles.configContainer}>
        <View style={styles.configHeader}>
          <FontAwesome6 name="server" size={18} color={theme.primary} />
          <Text style={styles.configTitle}>服务器配置</Text>
          {isBackendConfigured && (
            <TouchableOpacity onPress={() => setShowConfig(false)}>
              <FontAwesome6 name="xmark" size={18} color={theme.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.configHint}>
          请输入后端服务器地址（公网地址或内网穿透地址）
        </Text>

        <TextInput
          style={[styles.input, styles.configInput]}
          value={configUrl}
          onChangeText={(text) => {
            setConfigUrl(text);
            setConfigError(null);
          }}
          placeholder="http://121.196.226.188:9091"
          placeholderTextColor={theme.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        {configError && <Text style={styles.errorText}>{configError}</Text>}

        <TouchableOpacity
          style={[styles.button, styles.buttonPrimary, isConfiguring && styles.buttonDisabled]}
          onPress={handleConfigureBackend}
          disabled={isConfiguring}
        >
          {isConfiguring ? (
            <ActivityIndicator color={theme.buttonPrimaryText} />
          ) : (
            <>
              <FontAwesome6 name="link" size={16} color={theme.buttonPrimaryText} style={{ marginRight: 8 }} />
              <Text style={[styles.buttonText, styles.buttonPrimaryText]}>测试并保存</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.configHelp}>
          示例: http://your-server.com:9091 或 http://192.168.x.x:9091
        </Text>
      </View>
    );
  };

  // 渲染授权状态
  const renderLicenseStatus = () => {
    if (!isBackendConfigured) {
      return (
        <View style={styles.statusCard}>
          <FontAwesome6 name="server" size={32} color={theme.textMuted} style={{ marginBottom: 12 }} />
          <Text style={styles.statusLabel}>未连接服务器</Text>
          <Text style={[styles.statusValue, { color: theme.textMuted }]}>请先配置服务器地址</Text>
        </View>
      );
    }

    if (!licenseStatus) {
      return (
        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>授权状态</Text>
          <Text style={[styles.statusValue, { color: theme.textMuted }]}>未授权</Text>
          <Text style={styles.statusExpired}>请输入授权码激活</Text>
        </View>
      );
    }

    const statusColor = licenseStatus.valid ? theme.success : theme.error;
    const statusText = licenseStatus.valid ? '已授权' : '已过期';

    return (
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>授权状态</Text>
        <Text style={[styles.statusValue, { color: statusColor }]}>{statusText}</Text>
        
        {licenseStatus.valid && licenseStatus.totalRemainingDays && (
          <>
            <Text style={styles.statusSubtext}>
              总剩余 {licenseStatus.totalRemainingDays} 天
            </Text>
            
            {/* 进入游戏按钮 */}
            <TouchableOpacity
              style={[styles.button, styles.buttonPrimary, { marginTop: 16 }]}
              onPress={() => router.navigate('/game')}
            >
              <FontAwesome6 name="gamepad" size={18} color={theme.buttonPrimaryText} style={{ marginRight: 8 }} />
              <Text style={[styles.buttonText, styles.buttonPrimaryText]}>进入麻将分析</Text>
            </TouchableOpacity>
            
            {/* 显示所有授权 */}
            {licenseStatus.licenses && licenseStatus.licenses.length > 0 && (
              <View style={{ marginTop: 16 }}>
                <Text style={[styles.statusLabel, { marginBottom: 8 }]}>授权明细</Text>
                {licenseStatus.licenses.map((lic, index) => (
                  <View key={index} style={styles.licenseItem}>
                    <View style={styles.licenseItemLeft}>
                      <Text style={styles.licenseItemType}>
                        {LICENSE_TYPES.find(t => t.key === lic.licenseType)?.label || lic.licenseType}
                      </Text>
                    </View>
                    <View style={styles.licenseItemRight}>
                      <Text style={styles.licenseItemDays}>
                        {lic.remainingDays}天
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
        
        {!licenseStatus.valid && licenseStatus.latestExpiresAt && (
          <Text style={styles.statusExpired}>
            已于 {new Date(licenseStatus.latestExpiresAt).toLocaleDateString()} 过期
          </Text>
        )}
      </View>
    );
  };

  // 渲染授权码输入
  const renderLicenseInput = () => {
    if (!isBackendConfigured) return null;
    
    return (
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>输入授权码</Text>
        <TextInput
          style={styles.input}
          value={licenseCode}
          onChangeText={(text) => {
            setLicenseCode(text.toUpperCase());
            setError(null);
          }}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          placeholderTextColor={theme.textMuted}
          maxLength={16}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <Text style={styles.inputHint}>16位字母数字组合</Text>
        
        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, styles.buttonPrimary, isActivating && styles.buttonDisabled]}
          onPress={handleActivate}
          disabled={isActivating}
        >
          {isActivating ? (
            <ActivityIndicator color={theme.buttonPrimaryText} />
          ) : (
            <Text style={[styles.buttonText, styles.buttonPrimaryText]}>激活授权</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  // 渲染管理员面板
  const renderAdminPanel = () => {
    if (!isAuthenticated || user?.role !== 'admin') return null;

    return (
      <View style={styles.adminPanel}>
        <Text style={styles.adminPanelTitle}>管理面板 - 创建授权码</Text>
        
        <Text style={styles.inputLabel}>授权类型</Text>
        <View style={styles.licenseTypeSelector}>
          {LICENSE_TYPES.map((type) => (
            <TouchableOpacity
              key={type.key}
              style={[
                styles.licenseTypeButton,
                selectedType === type.key && styles.licenseTypeButtonActive,
              ]}
              onPress={() => setSelectedType(type.key)}
            >
              <Text
                style={[
                  styles.licenseTypeText,
                  selectedType === type.key && styles.licenseTypeTextActive,
                ]}
              >
                {type.label} ({type.days}天)
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>数量 (1-100)</Text>
        <TextInput
          style={[styles.input, { textAlign: 'left', letterSpacing: 1 }]}
          value={count}
          onChangeText={setCount}
          keyboardType="numeric"
          maxLength={3}
        />

        <TouchableOpacity
          style={[styles.button, styles.buttonPrimary, isCreating && styles.buttonDisabled]}
          onPress={handleCreateLicenses}
          disabled={isCreating}
        >
          {isCreating ? (
            <ActivityIndicator color={theme.buttonPrimaryText} />
          ) : (
            <Text style={[styles.buttonText, styles.buttonPrimaryText]}>生成授权码</Text>
          )}
        </TouchableOpacity>

        {createdCodes.length > 0 && (
          <View style={styles.codesList}>
            <Text style={styles.inputLabel}>生成的授权码</Text>
            {createdCodes.map((code, index) => (
              <TouchableOpacity
                key={index}
                style={styles.codeItem}
                onPress={() => handleCopyCode(code)}
              >
                <Text style={styles.codeText}>{code}</Text>
                <TouchableOpacity style={styles.copyButton} onPress={() => handleCopyCode(code)}>
                  <FontAwesome6 name="copy" size={16} color={theme.primary} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    );
  };

  // 渲染登录弹窗
  const renderLoginModal = () => {
    if (!showLogin) return null;

    return (
      <View style={{ 
        position: 'absolute', 
        top: 0, 
        left: 0, 
        right: 0, 
        bottom: 0, 
        backgroundColor: 'rgba(0,0,0,0.8)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        zIndex: 100,
      }}>
        <View style={{ 
          backgroundColor: theme.backgroundDefault,
          borderRadius: 8,
          padding: 24,
          width: '100%',
          maxWidth: 400,
        }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: theme.textPrimary, marginBottom: 20 }}>
            管理员登录
          </Text>

          <TextInput
            style={[styles.input, { textAlign: 'left', letterSpacing: 0, marginBottom: 12 }]}
            value={loginEmail}
            onChangeText={setLoginEmail}
            placeholder="邮箱"
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <TextInput
            style={[styles.input, { textAlign: 'left', letterSpacing: 0, marginBottom: 20 }]}
            value={loginPassword}
            onChangeText={setLoginPassword}
            placeholder="密码"
            placeholderTextColor={theme.textMuted}
            secureTextEntry
          />

          <TouchableOpacity
            style={[styles.button, styles.buttonPrimary, { marginBottom: 12 }]}
            onPress={handleLogin}
            disabled={isLoggingIn}
          >
            {isLoggingIn ? (
              <ActivityIndicator color={theme.buttonPrimaryText} />
            ) : (
              <Text style={[styles.buttonText, styles.buttonPrimaryText]}>登录</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={() => setShowLogin(false)}>
            <Text style={styles.buttonText}>取消</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // 加载状态
  if (isLoading) {
    return (
      <Screen backgroundColor={theme.backgroundRoot} statusBarStyle="light">
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={styles.loadingText}>加载中...</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle="light">
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Hero 区域 */}
        <View style={styles.heroContainer}>
          <Text style={styles.heroLabel}>MAHJONG ASSISTANT</Text>
          <Text style={styles.heroTitle}>麻将辅助器</Text>
          <Text style={styles.heroSubtitle}>万条筒+红中(癞子) · 无风牌</Text>
          <Text style={[styles.heroSubtitle, { color: theme.primary, marginTop: 4 }]}>版本: {APP_VERSION}</Text>
          <LinearGradient
            colors={[theme.primary, theme.accent]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.heroDivider}
          />
        </View>

        {/* 后端配置 */}
        {renderBackendConfig()}

        {/* 授权状态 */}
        {renderLicenseStatus()}

        {/* 授权码输入 */}
        {renderLicenseInput()}

        {/* 管理员面板 */}
        {renderAdminPanel()}

        {/* 登录入口 */}
        {isBackendConfigured && !isAuthenticated && (
          <TouchableOpacity style={styles.button} onPress={() => setShowLogin(true)}>
            <Text style={styles.buttonText}>管理员登录</Text>
          </TouchableOpacity>
        )}
        
        {/* 测试入口 - 直接进入游戏 */}
        <TouchableOpacity 
          style={[styles.button, styles.buttonPrimary, { marginTop: 20 }]} 
          onPress={() => router.navigate('/game')}
        >
          <FontAwesome6 name="gamepad" size={18} color={theme.buttonPrimaryText} style={{ marginRight: 8 }} />
          <Text style={[styles.buttonText, styles.buttonPrimaryText]}>进入麻将分析（测试模式）</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 登录弹窗 */}
      {renderLoginModal()}
    </Screen>
  );
}
