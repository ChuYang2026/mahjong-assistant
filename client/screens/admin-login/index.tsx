import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useTheme } from '@/hooks/useTheme';
import { useLicense } from '@/contexts/LicenseContext';
import { Screen } from '@/components/Screen';
import { createStyles } from './styles';

export default function AdminLoginScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  const { login, isBackendConfigured } = useLicense();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const handleLogin = async () => {
    if (!email.trim()) {
      setError('请输入邮箱');
      return;
    }
    if (!password.trim()) {
      setError('请输入密码');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    const result = await login(email.trim(), password);
    
    if (result.success) {
      router.replace('/admin');
    } else {
      setError(result.error || '登录失败');
    }
    
    setIsLoading(false);
  };
  
  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle="light">
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 标题 */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <FontAwesome6 name="user-shield" size={32} color={theme.primary} />
          </View>
          <Text style={styles.title}>管理员登录</Text>
          <Text style={styles.subtitle}>请输入管理员账号和密码</Text>
        </View>
        
        {/* 登录表单 */}
        <View style={styles.form}>
          {/* 邮箱 */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>邮箱</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setError(null);
              }}
              placeholder="admin@example.com"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
            />
          </View>
          
          {/* 密码 */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>密码</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setError(null);
              }}
              placeholder="请输入密码"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
              autoCapitalize="none"
            />
          </View>
          
          {/* 错误提示 */}
          {error && (
            <View style={styles.errorContainer}>
              <FontAwesome6 name="circle-exclamation" size={16} color={theme.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
          
          {/* 登录按钮 */}
          <TouchableOpacity
            style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={theme.buttonPrimaryText} />
            ) : (
              <>
                <FontAwesome6 name="right-to-bracket" size={18} color={theme.buttonPrimaryText} style={{ marginRight: 8 }} />
                <Text style={styles.loginButtonText}>登录</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
        
        {/* 返回按钮 */}
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <FontAwesome6 name="arrow-left" size={16} color={theme.textMuted} style={{ marginRight: 8 }} />
          <Text style={styles.backButtonText}>返回首页</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}
