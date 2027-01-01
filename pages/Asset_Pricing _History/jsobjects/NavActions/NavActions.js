export default {
  onNavClick: () => {
  const page = NavWidget.model.targetPage;
  navigateTo(page, {}, 'SAME_WINDOW');
},
  onSignOutClick: () => {
  storeValue('userEmail', '');
  storeValue('userName', '');
  storeValue('userRole', '');
  storeValue('userId', '');
  storeValue('orbitLastActive', 0);
  navigateTo('Login_Page', {}, 'SAME_WINDOW');
},
  onAvatarClick: () => {}
}