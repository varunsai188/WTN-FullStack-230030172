package edu.learnsphere.enrollment.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@ConfigurationProperties(prefix = "learnsphere.security")
public class InternalServiceSecurityProperties {
    private String internalAllowedServices = "certificate-service";
    private long internalMaxSkewSeconds = 60L;
    private Map<String, String> internalServiceKeys = new HashMap<>();

    public String getInternalAllowedServices() { return internalAllowedServices; }
    public void setInternalAllowedServices(String v) { this.internalAllowedServices = v; }
    public long getInternalMaxSkewSeconds() { return internalMaxSkewSeconds; }
    public void setInternalMaxSkewSeconds(long v) { this.internalMaxSkewSeconds = v; }
    public Map<String, String> getInternalServiceKeys() { return internalServiceKeys; }
    public void setInternalServiceKeys(Map<String, String> v) { this.internalServiceKeys = v; }
}
