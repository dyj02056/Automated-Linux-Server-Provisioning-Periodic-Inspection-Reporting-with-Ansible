# systemd 가 PID 1 로 동작하는 Rocky Linux 9 랩 이미지
FROM rockylinux:9

ENV container=docker

RUN dnf -y install \
      systemd openssh-server openssh-clients firewalld chrony lvm2 rsyslog \
      python3 sudo rsync tar util-linux e2fsprogs procps-ng iproute \
    && dnf clean all \
    && (cd /lib/systemd/system/sysinit.target.wants/ && for i in *; do [ "$i" = systemd-tmpfiles-setup.service ] || rm -f "$i"; done) \
    && rm -f /lib/systemd/system/multi-user.target.wants/* /etc/systemd/system/*.wants/* \
       /lib/systemd/system/local-fs.target.wants/* /lib/systemd/system/sockets.target.wants/*udev* \
       /lib/systemd/system/sockets.target.wants/*initctl* /lib/systemd/system/basic.target.wants/* \
    && systemctl enable sshd rsyslog

# Ansible 접속용 계정 (랩 전용 키는 compose 에서 마운트하거나 authorized_keys 로 주입)
RUN useradd -m -G wheel ansible \
    && echo 'ansible ALL=(ALL) NOPASSWD: ALL' > /etc/sudoers.d/ansible \
    && chmod 440 /etc/sudoers.d/ansible \
    && mkdir -p /home/ansible/.ssh && chmod 700 /home/ansible/.ssh \
    && chown ansible:ansible /home/ansible/.ssh \
    && ssh-keygen -A

COPY entrypoint-lvm.sh /usr/local/sbin/entrypoint-lvm.sh
RUN chmod 755 /usr/local/sbin/entrypoint-lvm.sh

EXPOSE 22
STOPSIGNAL SIGRTMIN+3
VOLUME ["/sys/fs/cgroup"]
ENTRYPOINT ["/usr/local/sbin/entrypoint-lvm.sh"]
