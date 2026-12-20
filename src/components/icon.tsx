import {
  Activity, AlertTriangle, ArrowLeft, ArrowRight, Baby, BadgeCheck, BarChart3, BedDouble, Bell, BookOpen, Building2, Bus,
  Calculator, Calendar, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign, CircleHelp,
  ClipboardCheck, ClipboardList, Clock, CreditCard, Download, ExternalLink, Eye, Facebook, FileText, FolderOpen, Globe, GraduationCap,
  HeartPulse, Info, Instagram, KeyRound, Landmark, Layers, LayoutDashboard, Library, Linkedin, ListChecks, Loader2, Lock, LogOut, Mail,
  MapPin, Megaphone, Menu, MessageSquare, MonitorPlay, MoreHorizontal, Moon, NotebookPen, Package, Palette, PartyPopper, PenLine, Phone,
  PieChart, PlayCircle, Plus, Printer, QrCode, Quote, Receipt, RefreshCw, Rocket, School, Search, Send, Settings, Shield, ShieldAlert,
  SlidersHorizontal, Smartphone, Sparkles, Star, Sun, Timer, Trash2, TrendingUp, Trophy, Upload, User, UserCog, UserPlus, Users, Wallet,
  WifiOff, X, XCircle, Zap, Pencil,
  type LucideIcon,
} from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  Activity, AlertTriangle, ArrowLeft, ArrowRight, Baby, BadgeCheck, BarChart3, BedDouble, Bell, BookOpen, Building2, Bus,
  Calculator, Calendar, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign, CircleHelp,
  ClipboardCheck, ClipboardList, Clock, CreditCard, Download, ExternalLink, Eye, Facebook, FileText, FolderOpen, Globe, GraduationCap,
  HeartPulse, Info, Instagram, KeyRound, Landmark, Layers, LayoutDashboard, Library, Linkedin, ListChecks, Loader2, Lock, LogOut, Mail,
  MapPin, Megaphone, Menu, MessageSquare, MonitorPlay, MoreHorizontal, Moon, NotebookPen, Package, Palette, PartyPopper, PenLine, Phone,
  PieChart, PlayCircle, Plus, Printer, QrCode, Quote, Receipt, RefreshCw, Rocket, School, Search, Send, Settings, Shield, ShieldAlert,
  SlidersHorizontal, Smartphone, Sparkles, Star, Sun, Timer, Trash2, TrendingUp, Trophy, Upload, User, UserCog, UserPlus, Users, Wallet,
  WifiOff, X, XCircle, Zap, Pencil,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  const Cmp = ICONS[name] ?? Sparkles;
  return <Cmp className={className} aria-hidden />;
}
