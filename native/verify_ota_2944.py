"""Run unmodified install and activation methods on a JVM using a temporary profile.
Usage: python3 native/verify_ota_2944.py old.zip /tmp/new
The WebView and the Android preferences backend are not part of this test.
"""
from pathlib import Path
import tempfile,sys,subprocess,json
src=Path(__file__).parent
before=Path(sys.argv[1]).resolve()
after=Path(sys.argv[2]).resolve()
manifest=json.loads((after/'latest.json').read_text())
assert manifest['version_code']==29044 and manifest['min_shell']==25004
header="""import java.io.*;
import java.util.*;
import java.util.zip.*;
import java.nio.file.*;
import java.nio.charset.*;
import java.security.*;
class Probe {
 static final class Log {static void w(String t,String m){System.err.println(m);}}
 static final class Prefs {
   Map<String,Integer> entries=new HashMap<>();
   int getInt(String key,int def){return entries.getOrDefault(key,def);}
   Prefs edit(){return this;}
   Prefs putInt(String k,int v){entries.put(k,v);return this;}
   Prefs remove(String k){entries.remove(k);return this;}
   boolean commit(){return true;}
 }
 final Prefs updatePrefs=new Prefs();
 File currentContent;
 File getFilesDir(){return new File("profile");}
"""
body="""
 public static void main(String[] args) throws Exception {
   Probe shell=new Probe();
   byte[] original=Files.readAllBytes(Path.of(args[0]));
   byte[] bundle=Files.readAllBytes(Path.of(args[1]));
   if(!sha256(bundle).equals(args[2])||bundle.length>MAX_BUNDLE_BYTES)throw new IOException("invalid hash or size");
   shell.installBundle(original,29040);
   shell.activatePendingOnStartup();
   File old=shell.currentContent;
   Path sentinel=Path.of("profile","progress");
   Files.writeString(sentinel,"save-42");
   shell.installBundle(bundle,29044);
   if(shell.updatePrefs.getInt("active",0)!=29040 || shell.updatePrefs.getInt("pending",0)!=29044)throw new IllegalStateException("activation ordering");
   shell.activatePendingOnStartup();
   for(int restart=0;restart<2;restart++){
     shell.currentContent=null;
     shell.activatePendingOnStartup();
     if(!shell.currentContent.getName().equals("v29044") || shell.updatePrefs.getInt("active",0)!=29044 ||
        shell.updatePrefs.getInt("pending",0)!=0 || !Files.readString(sentinel).equals("save-42"))throw new IllegalStateException();
     for(String file:List.of("index.html","ai-worker.js")){
       if(!new File(old,file).exists()||!Arrays.equals(Files.readAllBytes(new File(shell.currentContent,file).toPath()),Files.readAllBytes(Path.of(args[3],file))))throw new IOException(file);
     }
   }
   try{shell.installBundle(Arrays.copyOf(bundle,512),29045);throw new IllegalStateException("partial update accepted");}
   catch(IOException expected){}
   shell.activatePendingOnStartup();
   if(!shell.currentContent.getName().equals("v29044"))throw new IllegalStateException("previous content lost");
   System.out.println("PASS "+args[4]+" 29040 -> staged 29044 -> 2 restarts -> incomplete update rejected, previous bundle and sentinel intact");
 }
}
"""
for apk in ['254','255']:
    code=(src/('PrimeUpdater'+apk+'Activity.java')).read_text()
    def clip(a,b):return code[code.index(a):code.index(b,code.index(a))]
    hq=clip('  private static final int HQ_CODE','  private static final String HOST') if apk=='255' else ''
    probe=header+hq+clip('  private static final int BASE_CONTENT_CODE','  private static final String UPDATE_MANIFEST')+clip('  private File contentRoot()', '  private byte[] readLimited(')+clip('  private static String sha256(', '  private void showUpdateError(')+body
    with tempfile.TemporaryDirectory() as work:
        (Path(work)/'Probe.java').write_text(probe)
        subprocess.run(['java','Probe.java',before,after/'prime-content-v2.9.44.zip',manifest['sha256'],after,apk],cwd=work,check=True)
